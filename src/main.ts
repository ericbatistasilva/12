import { GameSettings, SavedWorldData, WorldMetadata } from './core/gameState.js';
import {
  BlockId,
  CRAFTING_RECIPES,
  HOTBAR_SIZE,
  getBlockDefinition,
  getItemAttackDamage,
  getMiningDurationSeconds,
  isBlockUnbreakable,
  isItemFood
} from './core/types.js';
import { GameEngine } from './engine/gameEngine.js';
import { WorldGenerator } from './world/worldGenerator.js';
import { ChunkManager } from './world/chunkManager.js';
import { MobManager } from './world/mobManager.js';
import { PlayerController } from './player/playerController.js';
import {
  TargetBlockHit,
  mineTargetedBlock,
  placeBlockAtTarget,
  raycastBlocks
} from './building/blockInteraction.js';
import { InventoryManager } from './inventory/inventoryManager.js';
import { WORLD_SAVE_VERSION, WorldStorage } from './persistence/worldStorage.js';
import { SoundEngine } from './audio/soundEngine.js';
import { HudController, ScreenOverlay } from './ui/hudController.js';
import { GameMode, SurvivalSystem } from './survival/survivalSystem.js';
import {
  PolliConnectElement,
  PollinationsGuideClient,
  WorldGuideContext
} from './ai/pollinationsClient.js';

class BlockWorldApp {
  private readonly storage = new WorldStorage();
  private readonly sound = new SoundEngine();
  private readonly engine: GameEngine;
  private readonly hud: HudController;

  private settings: GameSettings;
  private activeScreen: ScreenOverlay = 'menu';
  private settingsReturnScreen: 'menu' | 'pause' = 'menu';
  private aiReturnScreen: 'menu' | 'pause' | 'none' = 'menu';
  private readonly pollinations = new PollinationsGuideClient();

  private currentMeta: WorldMetadata | null = null;
  private generator: WorldGenerator | null = null;
  private chunks: ChunkManager | null = null;
  private mobs: MobManager | null = null;
  private survival: SurvivalSystem | null = null;
  private player: PlayerController | null = null;
  private inventory: InventoryManager;
  private currentTarget: TargetBlockHit | null = null;

  private isMiningHeld = false;
  private miningBlockKey = '';
  private miningElapsed = 0;

  private lastFrameTime = 0;
  private stepAccumulator = 0;
  private fpsFrames = 0;
  private fpsElapsed = 0;
  private idleRenderAccumulator = 0;

  constructor() {
    this.settings = this.storage.loadSettings();
    this.sound.configure(this.settings.sfxVolume, this.settings.muted);

    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    if (!canvas) {
      throw new Error('Canvas #game-canvas não encontrado.');
    }

    this.engine = new GameEngine(canvas, this.settings);
    this.inventory = new InventoryManager();

    this.hud = new HudController({
      onStartNewWorld: (name, seed, mode) => {
        this.sound.playClick();
        this.startNewWorld(name, seed, mode);
      },
      onLoadWorld: (worldId) => {
        this.sound.playClick();
        this.loadSavedWorld(worldId);
      },
      onDeleteWorld: (worldId) => {
        this.sound.playClick();
        this.storage.deleteWorld(worldId);
        this.hud.renderSavedWorlds(this.storage.listWorlds());
        this.hud.showToast('Mundo removido.');
      },
      onSelectHotbarSlot: (index) => {
        this.sound.playClick();
        this.inventory.setSelectedHotbarIndex(index);
        this.hud.renderHotbar(this.inventory);
      },
      onAssignInventoryBlock: (blockId) => {
        this.sound.playClick();
        this.inventory.assignBlockToSelectedHotbar(blockId);
        this.hud.renderHotbar(this.inventory);
        this.hud.renderInventoryModal(this.inventory);
      },
      onCraftRecipe: (recipeId) => {
        const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
        if (!recipe) return;
        if (this.inventory.craftRecipe(recipe)) {
          this.sound.playPlace();
          this.hud.renderHotbar(this.inventory);
          this.hud.renderInventoryModal(this.inventory);
          this.hud.showToast(`Fabricado: ${recipe.name}`);
        }
      },
      onCloseInventory: () => {
        this.sound.playClick();
        this.closeInventoryAndLock();
      },
      onResumeGame: () => {
        this.sound.playClick();
        this.resumeGameAndLock();
      },
      onSaveWorldNow: () => {
        this.sound.playClick();
        this.saveCurrentWorld();
      },
      onOpenSettings: (from) => {
        this.sound.playClick();
        this.settingsReturnScreen = from;
        this.hud.populateSettingsForm(this.settings);
        this.setOverlay('settings');
      },
      onCloseSettings: () => {
        this.sound.playClick();
        this.setOverlay(this.settingsReturnScreen);
      },
      onSaveSettings: (updated) => {
        this.sound.playClick();
        this.settings = updated;
        this.storage.saveSettings(updated);
        this.sound.configure(updated.sfxVolume, updated.muted);
        this.engine.applySettings(updated);
        const profile = this.engine.getActiveProfile();
        this.player?.setSensitivity(updated.mouseSensitivity);
        if (this.chunks && this.player) {
          this.chunks.setVertexAoEnabled(profile.enableVertexAo);
          this.chunks.updateAroundPosition(
            this.player.position.x,
            this.player.position.z,
            this.settings.renderDistance,
            12
          );
        }
        this.hud.showToast('Opções aplicadas e salvas.');
        this.setOverlay(this.settingsReturnScreen);
      },
      onExitToMenu: () => {
        this.sound.playClick();
        this.saveCurrentWorld();
        this.exitPointerLock();
        this.teardownWorld();
        this.hud.renderSavedWorlds(this.storage.listWorlds());
        this.setOverlay('menu');
      },
      onOpenAiGuide: (from) => {
        this.sound.playClick();
        this.aiReturnScreen = from;
        this.syncPollinationsAuth();
        this.setOverlay('ai');
      },
      onCloseAiGuide: () => {
        this.sound.playClick();
        if (this.aiReturnScreen === 'none' && this.isInWorld()) {
          this.resumeGameAndLock();
        } else {
          this.setOverlay(this.aiReturnScreen);
        }
      },
      onAskAiGuide: (question) => {
        void this.handleAskAiGuide(question);
      },
      onGenerateAiQuest: () => {
        void this.handleGenerateAiQuest();
      }
    });

    this.hud.renderSavedWorlds(this.storage.listWorlds());
    this.hud.renderHotbar(this.inventory);
    this.setOverlay('menu');
    this.bindPollinationsConnect();
    this.bindWindowEvents();
    this.startLoop();
  }

  private bindPollinationsConnect(): void {
    const connectEl = document.getElementById('polli-connect-btn') as PolliConnectElement | null;
    if (!connectEl) return;
    const sync = () => {
      this.pollinations.setApiKey(connectEl.apiKey ?? null);
      this.hud.setAiStatus(this.pollinations.isConnected());
    };
    connectEl.addEventListener('change', sync);
    window.setTimeout(sync, 400);
    sync();
  }

  private syncPollinationsAuth(): void {
    const connectEl = document.getElementById('polli-connect-btn') as PolliConnectElement | null;
    if (connectEl && typeof connectEl.apiKey !== 'undefined') {
      this.pollinations.setApiKey(connectEl.apiKey);
    }
    this.hud.setAiStatus(this.pollinations.isConnected());
  }

  private buildGuideContext(): WorldGuideContext {
    const dn = this.engine.dayNight.getState();
    const selectedDef = getBlockDefinition(this.inventory.getSelectedBlockId());
    let biome = 'Planície';
    if (this.generator && this.player) {
      biome = this.generator.getBiomeAt(Math.floor(this.player.position.x), Math.floor(this.player.position.z));
    }
    return {
      worldName: this.currentMeta?.name ?? 'Menu Principal',
      mode: this.survival?.mode ?? 'survival',
      biome,
      clockLabel: dn.clockLabel,
      period: dn.period,
      moonPhase: dn.moonPhase.name,
      dayCount: dn.dayCount,
      health: this.survival?.health ?? 20,
      hunger: this.survival?.hunger ?? 20,
      selectedItem: selectedDef.name
    };
  }

  private async handleAskAiGuide(question: string): Promise<void> {
    this.syncPollinationsAuth();
    this.hud.setAiLoading(true);
    try {
      const answer = await this.pollinations.askWorldGuide(question, this.buildGuideContext());
      this.hud.setAiResponse(answer, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao consultar Pollinations.ai.';
      this.hud.setAiResponse(msg, true);
    } finally {
      this.hud.setAiLoading(false);
    }
  }

  private async handleGenerateAiQuest(): Promise<void> {
    this.syncPollinationsAuth();
    this.hud.setAiLoading(true);
    try {
      const quest = await this.pollinations.generateSurvivalQuest(this.buildGuideContext());
      this.hud.setAiResponse(quest, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar missão via Pollinations.ai.';
      this.hud.setAiResponse(msg, true);
    } finally {
      this.hud.setAiLoading(false);
    }
  }

  private resetMining(): void {
    this.isMiningHeld = false;
    this.miningBlockKey = '';
    this.miningElapsed = 0;
    this.hud.updateMiningProgress(0);
  }

  private tryEatSelectedFood(): boolean {
    if (!this.survival || this.survival.mode !== 'survival') return false;
    const selectedId = this.inventory.getSelectedBlockId();
    if (!isItemFood(selectedId) || this.inventory.getCount(selectedId) <= 0) {
      return false;
    }
    const def = getBlockDefinition(selectedId);
    if (this.survival.eatFood(def.foodHunger ?? 4, def.foodHealth ?? 2)) {
      this.inventory.consumeItem(selectedId, 1);
      this.sound.playClick();
      this.hud.renderHotbar(this.inventory);
      this.hud.showToast(`Comeu ${def.name} (+${def.foodHunger ?? 4} fome)`);
      return true;
    }
    this.hud.showToast('Você já está com vida e fome cheias.');
    return true;
  }

  private wearEquippedTool(): void {
    if (!this.survival || this.survival.mode !== 'survival') return;
    const selectedId = this.inventory.getSelectedBlockId();
    const res = this.inventory.damageTool(selectedId, 1);
    if (res.broken) {
      this.hud.showToast(`${getBlockDefinition(selectedId).name} quebrou!`, 2000);
    }
  }

  private bindWindowEvents(): void {
    window.addEventListener('resize', () => {
      this.engine.resize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
        return;
      }

      if (e.code === 'KeyH' && this.isInWorld()) {
        e.preventDefault();
        if (this.activeScreen === 'ai') {
          this.resumeGameAndLock();
        } else if (this.activeScreen === 'none') {
          this.aiReturnScreen = 'none';
          this.syncPollinationsAuth();
          this.setOverlay('ai');
        }
        return;
      }

      if (e.code === 'KeyE' && this.isInWorld()) {
        e.preventDefault();
        if (this.activeScreen === 'inventory') {
          this.closeInventoryAndLock();
        } else if (this.activeScreen === 'none') {
          this.openInventory();
        }
        return;
      }

      if (e.code === 'Escape' && this.isInWorld()) {
        if (this.activeScreen === 'inventory' || this.activeScreen === 'settings' || this.activeScreen === 'ai') {
          this.setOverlay('pause');
          return;
        }
        if (this.activeScreen === 'none') {
          this.setOverlay('pause');
          return;
        }
      }

      if (this.activeScreen === 'none' && this.player) {
        if (e.code === 'KeyT') {
          const state = this.engine.advanceTimeHours(3);
          this.hud.showToast(`Hora: ${state.clockLabel} • ${state.period} (${state.moonPhase.name})`, 2200);
          return;
        }

        if (e.code === 'Space' && this.player.grounded) {
          this.sound.playJump();
        }
        this.player.handleKeyDown(e.code);

        if (e.code.startsWith('Digit')) {
          const digit = Number(e.code.replace('Digit', ''));
          if (digit >= 1 && digit <= 9) {
            this.inventory.setSelectedHotbarIndex(digit - 1);
            this.hud.renderHotbar(this.inventory);
          } else if (digit === 0 && HOTBAR_SIZE >= 10) {
            this.inventory.setSelectedHotbarIndex(9);
            this.hud.renderHotbar(this.inventory);
          }
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.player?.handleKeyUp(e.code);
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.resetMining();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.activeScreen === 'none' && this.player) {
        this.player.handleMouseMove(e.movementX, e.movementY);
      }
    });

    window.addEventListener(
      'wheel',
      (e) => {
        if (this.activeScreen === 'none' && this.isInWorld()) {
          const delta = e.deltaY > 0 ? 1 : -1;
          this.inventory.cycleHotbarSelection(delta);
          this.hud.renderHotbar(this.inventory);
        }
      },
      { passive: true }
    );

    this.engine.canvas.addEventListener('mousedown', (e) => {
      if (!this.isInWorld() || this.activeScreen !== 'none') return;

      if (!this.player?.isPointerLocked()) {
        this.requestPointerLock();
        return;
      }

      if (!this.chunks || !this.player || !this.survival) return;

      if (e.button === 0) {
        this.engine.triggerHandSwing();

        // 1. Verifica ataque em mob primeiro
        if (this.mobs) {
          const dmg = getItemAttackDamage(this.inventory.getSelectedBlockId());
          const mobHit = this.mobs.hitMobFromRay(
            this.player.getEyePosition(),
            this.player.getLookDirection(),
            4.2,
            dmg
          );
          if (mobHit.hit && mobHit.mob) {
            this.sound.playMine();
            this.wearEquippedTool();
            this.hud.renderHotbar(this.inventory);
            if (mobHit.killed) {
              if (mobHit.dropId && mobHit.dropCount) {
                this.inventory.addItem(mobHit.dropId, mobHit.dropCount);
                this.hud.renderHotbar(this.inventory);
                this.hud.showToast(
                  `${mobHit.mob.name} derrotado! +${mobHit.dropCount} ${getBlockDefinition(mobHit.dropId).name}`
                );
              }
            } else {
              this.hud.showToast(`${mobHit.mob.name} (${Math.max(0, mobHit.mob.health)}/${mobHit.mob.maxHealth} HP)`, 900);
            }
            return;
          }
        }

        // 2. No modo Criativo quebra instantaneamente; no Sobrevivência inicia mineração progressiva
        if (this.survival.mode === 'creative') {
          const res = mineTargetedBlock(this.currentTarget, this.chunks, this.inventory, false);
          if (res.ok) {
            this.sound.playMine();
            this.chunks.rebuildAllDirtyMeshes();
            this.hud.renderHotbar(this.inventory);
          }
        } else {
          if (this.currentTarget && isBlockUnbreakable(this.currentTarget.blockId)) {
            this.hud.showToast('Rocha Matriz (Bedrock) é indestrutível!', 1600);
            return;
          }
          this.isMiningHeld = true;
          this.miningElapsed = 0;
        }
      } else if (e.button === 2) {
        // Interação estilo Minecraft com Bancada de Trabalho e Fornalha colocadas no mundo
        if (
          this.currentTarget &&
          (this.currentTarget.blockId === BlockId.CRAFTING_TABLE ||
            this.currentTarget.blockId === BlockId.FURNACE)
        ) {
          this.sound.playClick();
          this.openInventory();
          return;
        }

        if (this.tryEatSelectedFood()) {
          return;
        }
        const res = placeBlockAtTarget(
          this.currentTarget,
          this.player.position,
          this.chunks,
          this.inventory
        );
        if (res.ok) {
          this.engine.triggerHandSwing();
          this.sound.playPlace();
          this.chunks.rebuildAllDirtyMeshes();
          this.hud.renderHotbar(this.inventory);
        } else if (res.reason) {
          this.hud.showToast(res.reason, 1400);
        }
      }
    });

    this.engine.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.engine.canvas;
      this.player?.setPointerLocked(locked);
      if (!locked && this.isInWorld() && this.activeScreen === 'none') {
        this.resetMining();
        this.setOverlay('pause');
      }
    });
  }

  private isInWorld(): boolean {
    return this.currentMeta !== null && this.chunks !== null && this.player !== null;
  }

  private setOverlay(screen: ScreenOverlay): void {
    this.activeScreen = screen;
    if (screen !== 'none') {
      this.resetMining();
      this.player?.resetInputs();
      this.exitPointerLock();
    }
    this.hud.setScreen(screen, this.isInWorld());
  }

  private requestPointerLock(): void {
    try {
      this.engine.canvas.requestPointerLock?.();
    } catch {
      // Ambientes sem suporte a pointer lock ainda permitem interação direta
    }
  }

  private exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignora erro caso já desbloqueado
    }
  }

  private openInventory(): void {
    this.hud.renderInventoryModal(this.inventory);
    this.setOverlay('inventory');
  }

  private closeInventoryAndLock(): void {
    this.setOverlay('none');
    this.requestPointerLock();
  }

  private resumeGameAndLock(): void {
    this.setOverlay('none');
    this.requestPointerLock();
  }

  private teardownWorld(): void {
    this.resetMining();
    this.chunks?.disposeAll();
    this.mobs?.disposeAll();
    this.chunks = null;
    this.mobs = null;
    this.survival = null;
    this.generator = null;
    this.player = null;
    this.currentMeta = null;
    this.currentTarget = null;
    this.engine.updateTargetHighlight(null);
    this.engine.updateHeldTorchLight(0, 0, 0, false);
  }

  private startNewWorld(name: string, seed: string, mode: GameMode): void {
    this.teardownWorld();

    const gen = new WorldGenerator(seed);
    const spawn = gen.findSafeSpawn(0, 0);
    const now = new Date().toISOString();

    const meta: WorldMetadata = {
      id: `world_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      seed: gen.seedString,
      createdAt: now,
      updatedAt: now,
      playerPosition: spawn,
      yaw: 0,
      pitch: 0,
      gameMode: mode,
      dayTime: 0.32,
      dayCount: 1,
      health: 20,
      hunger: 20
    };

    const chunkMgr = new ChunkManager(
      gen,
      this.engine.scene,
      this.engine.opaqueMaterial,
      this.engine.transparentMaterial
    );
    chunkMgr.setVertexAoEnabled(this.engine.getActiveProfile().enableVertexAo);

    const playerCtrl = new PlayerController(spawn, 0, 0);
    playerCtrl.setSensitivity(this.settings.mouseSensitivity);

    this.inventory = new InventoryManager();
    this.generator = gen;
    this.chunks = chunkMgr;
    this.mobs = new MobManager(this.engine.scene);
    this.survival = new SurvivalSystem(mode, 20, 20);
    this.player = playerCtrl;
    this.currentMeta = meta;
    this.engine.setDayNightState(0.32, 1);

    chunkMgr.updateAroundPosition(spawn.x, spawn.z, this.settings.renderDistance, 25);
    this.hud.renderHotbar(this.inventory);
    this.hud.updateSurvivalHud(this.survival.getSnapshot());
    this.setOverlay('none');
    this.requestPointerLock();
    this.hud.showToast(`Mundo "${meta.name}" criado (${mode === 'survival' ? 'Sobrevivência' : 'Criativo'})!`);
  }

  private loadSavedWorld(worldId: string): void {
    const saved = this.storage.loadWorld(worldId);
    if (!saved) {
      this.hud.showToast('Não foi possível carregar o mundo selecionado.');
      return;
    }

    this.teardownWorld();

    const gen = new WorldGenerator(saved.meta.seed);
    const chunkMgr = new ChunkManager(
      gen,
      this.engine.scene,
      this.engine.opaqueMaterial,
      this.engine.transparentMaterial
    );
    chunkMgr.setVertexAoEnabled(this.engine.getActiveProfile().enableVertexAo);
    chunkMgr.loadSavedChunks(saved.modifiedChunks);

    const playerCtrl = new PlayerController(
      saved.meta.playerPosition,
      saved.meta.yaw,
      saved.meta.pitch
    );
    playerCtrl.setSensitivity(this.settings.mouseSensitivity);

    const mode: GameMode = saved.meta.gameMode === 'creative' ? 'creative' : 'survival';

    this.inventory = new InventoryManager(
      saved.inventory,
      saved.hotbarBlockIds,
      saved.selectedHotbarIndex
    );
    this.generator = gen;
    this.chunks = chunkMgr;
    this.mobs = new MobManager(this.engine.scene);
    this.survival = new SurvivalSystem(mode, saved.meta.health ?? 20, saved.meta.hunger ?? 20);
    this.player = playerCtrl;
    this.currentMeta = { ...saved.meta, gameMode: mode };
    this.engine.setDayNightState(saved.meta.dayTime ?? 0.32, saved.meta.dayCount ?? 1);

    chunkMgr.updateAroundPosition(
      saved.meta.playerPosition.x,
      saved.meta.playerPosition.z,
      this.settings.renderDistance,
      25
    );
    this.hud.renderHotbar(this.inventory);
    this.hud.updateSurvivalHud(this.survival.getSnapshot());
    this.setOverlay('none');
    this.requestPointerLock();
    this.hud.showToast(`Mundo "${saved.meta.name}" carregado.`);
  }

  private saveCurrentWorld(): void {
    if (!this.currentMeta || !this.chunks || !this.player) return;

    const dn = this.engine.dayNight.getState();
    this.currentMeta.updatedAt = new Date().toISOString();
    this.currentMeta.playerPosition = { ...this.player.position };
    this.currentMeta.yaw = this.player.yaw;
    this.currentMeta.pitch = this.player.pitch;
    this.currentMeta.dayTime = dn.dayTime;
    this.currentMeta.dayCount = dn.dayCount;
    if (this.survival) {
      this.currentMeta.gameMode = this.survival.mode;
      this.currentMeta.health = this.survival.health;
      this.currentMeta.hunger = this.survival.hunger;
    }

    const invSerialized = this.inventory.serialize();
    const payload: SavedWorldData = {
      version: WORLD_SAVE_VERSION,
      meta: { ...this.currentMeta },
      inventory: invSerialized.inventory,
      hotbarBlockIds: invSerialized.hotbarBlockIds,
      selectedHotbarIndex: invSerialized.selectedHotbarIndex,
      modifiedChunks: this.chunks.getModifiedChunksSerialized()
    };

    const res = this.storage.saveWorld(payload);
    if (res.ok) {
      this.hud.showToast('Mundo salvo localmente!');
    } else {
      this.hud.showToast(`Erro ao salvar: ${res.errors.join('; ')}`, 3500);
    }
  }

  private startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastFrameTime) / 1000);
      const dt = Math.min(rawDt, 0.05);
      this.lastFrameTime = now;

      if (
        this.activeScreen === 'none' &&
        this.isInWorld() &&
        this.player &&
        this.chunks &&
        this.generator &&
        this.currentMeta &&
        this.survival &&
        this.mobs
      ) {
        const prevPos = { ...this.player.position };
        this.player.update(dt, this.chunks, this.engine.camera);

        const movedDist = Math.hypot(
          this.player.position.x - prevPos.x,
          this.player.position.z - prevPos.z
        );
        if (this.player.grounded && movedDist > 0.01) {
          this.stepAccumulator += movedDist;
          if (this.stepAccumulator >= 2.2) {
            this.stepAccumulator = 0;
            this.sound.playStep();
          }
        }

        const profile = this.engine.getActiveProfile();
        this.chunks.updateAroundPosition(
          this.player.position.x,
          this.player.position.z,
          this.settings.renderDistance,
          profile.maxMeshRebuildsPerFrame,
          profile.maxChunkGensPerFrame
        );

        // Ciclo dia/noite, pôr do sol e fases da lua
        const dn = this.engine.updateDayNight(dt);
        this.engine.syncSunWithPlayer(this.player.position.x, this.player.position.z);
        const equippedId = this.inventory.getSelectedBlockId();
        this.engine.updateHeldTorchLight(
          this.player.position.x,
          this.player.position.y,
          this.player.position.z,
          equippedId === BlockId.TORCH
        );
        this.engine.updateHeldItemVisual(equippedId, dt, movedDist, this.isMiningHeld);

        // Mobs no mundo (passivos de dia, zumbis à noite)
        const mobTick = this.mobs.update(dt, this.player.position, this.chunks, dn.isNight, profile.maxMobs);
        if (mobTick.playerDamage > 0) {
          const hitRes = this.survival.applyDamage(mobTick.playerDamage);
          if (hitRes.tookDamage) {
            this.hud.showToast(`Atacado por ${mobTick.attackerName ?? 'Mob'}!`, 1200);
          }
        }

        // Sobrevivência (fome, queda, afogamento, regeneração e respawn)
        const headBlock = this.chunks.getBlockAt(
          Math.floor(this.player.position.x),
          Math.floor(this.player.position.y + 1.5),
          Math.floor(this.player.position.z)
        );
        const survRes = this.survival.update(
          dt,
          this.player.position,
          this.player.grounded,
          headBlock === BlockId.WATER,
          movedDist,
          movedDist > 0.12
        );
        if (survRes.tookDamage && survRes.reason) {
          this.hud.showToast(`Dano: ${survRes.reason} (-${survRes.damageAmount})`, 1300);
        }
        if (this.survival.isDead) {
          const respawnPos = this.generator.findSafeSpawn(0, 0);
          this.player.position = { ...respawnPos };
          this.player.velocity = { x: 0, y: 0, z: 0 };
          this.survival.respawn();
          this.hud.showToast('Você morreu! Renascendo no ponto inicial...', 2800);
        }
        this.hud.updateSurvivalHud(this.survival.getSnapshot());

        // Raycast de bloco e mineração progressiva
        const target = raycastBlocks(
          this.player.getEyePosition(),
          this.player.getLookDirection(),
          this.chunks
        );
        this.currentTarget = target;
        this.engine.updateTargetHighlight(target);

        if (this.isMiningHeld && this.survival.mode === 'survival' && target && !isBlockUnbreakable(target.blockId)) {
          const key = `${target.blockPos.x},${target.blockPos.y},${target.blockPos.z}`;
          if (key !== this.miningBlockKey) {
            this.miningBlockKey = key;
            this.miningElapsed = 0;
          }
          const duration = getMiningDurationSeconds(target.blockId, equippedId);
          this.miningElapsed += dt;
          const ratio = Math.min(1, this.miningElapsed / duration);
          this.hud.updateMiningProgress(ratio);
          if (this.miningElapsed >= duration) {
            this.miningElapsed = 0;
            this.miningBlockKey = '';
            this.hud.updateMiningProgress(0);
            const res = mineTargetedBlock(target, this.chunks, this.inventory, true);
            if (res.ok) {
              this.sound.playMine();
              this.wearEquippedTool();
              this.chunks.rebuildAllDirtyMeshes();
              this.hud.renderHotbar(this.inventory);
              if (res.reason) {
                this.hud.showToast(res.reason, 2200);
              }
            }
          }
        } else if (!this.isMiningHeld || !target) {
          this.miningBlockKey = '';
          this.miningElapsed = 0;
          this.hud.updateMiningProgress(0);
        }

        const biome = this.generator.getBiomeAt(
          Math.floor(this.player.position.x),
          Math.floor(this.player.position.z)
        );
        this.hud.updateHudTelemetry(
          this.currentMeta.name,
          this.player.position.x,
          this.player.position.y,
          this.player.position.z,
          biome,
          target
        );
        this.hud.updateTimeTelemetry(
          `Dia ${dn.dayCount} • ${dn.clockLabel} • ${dn.period} • ${dn.moonPhase.name}`
        );

        this.fpsFrames++;
        this.fpsElapsed += rawDt;
        if (this.fpsElapsed >= 0.5) {
          this.hud.updateFps(this.fpsFrames / this.fpsElapsed);
          this.fpsFrames = 0;
          this.fpsElapsed = 0;
        }

        this.engine.render(dt);
      } else {
        // Em menus ou pausa, reduz taxa de renderização para poupar CPU/GPU em PCs fracos
        this.idleRenderAccumulator += rawDt;
        if (this.idleRenderAccumulator >= 1 / 15) {
          const idleDt = Math.min(this.idleRenderAccumulator, 0.1);
          this.idleRenderAccumulator = 0;
          this.engine.render(idleDt);
        }
      }

      window.requestAnimationFrame(tick);
    };

    window.requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new BlockWorldApp();
});
