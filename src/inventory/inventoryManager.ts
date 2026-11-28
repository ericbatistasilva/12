import {
  BlockId,
  CraftingRecipe,
  HOTBAR_SIZE,
  PLACEABLE_BLOCKS,
  getBlockDefinition
} from '../core/types.js';
import { InventorySlot } from '../core/gameState.js';

export class InventoryManager {
  public slots: InventorySlot[] = [];
  public hotbarBlockIds: number[] = [];
  public selectedHotbarIndex = 0;
  private readonly toolDurability = new Map<number, number>();

  constructor(
    initialSlots?: InventorySlot[],
    initialHotbar?: number[],
    selectedIndex = 0
  ) {
    if (initialSlots && initialSlots.length > 0) {
      this.slots = initialSlots.map((s) => ({ blockId: s.blockId, count: Math.max(0, s.count) }));
    } else {
      this.resetDefaultInventory();
    }

    if (initialHotbar && initialHotbar.length === HOTBAR_SIZE) {
      this.hotbarBlockIds = [...initialHotbar];
    } else {
      this.hotbarBlockIds = [
        BlockId.WOOD_PICKAXE,
        BlockId.WOOD_AXE,
        BlockId.WOOD_SWORD,
        BlockId.TORCH,
        BlockId.APPLE,
        BlockId.CRAFTING_TABLE,
        BlockId.COBBLESTONE,
        BlockId.PLANKS,
        BlockId.SAND
      ].slice(0, HOTBAR_SIZE);
      while (this.hotbarBlockIds.length < HOTBAR_SIZE) {
        this.hotbarBlockIds.push(PLACEABLE_BLOCKS[0] ?? BlockId.DIRT);
      }
    }

    this.setSelectedHotbarIndex(selectedIndex);
  }

  resetDefaultInventory(): void {
    this.slots = [
      { blockId: BlockId.WOOD_PICKAXE, count: 1 },
      { blockId: BlockId.WOOD_AXE, count: 1 },
      { blockId: BlockId.WOOD_SWORD, count: 1 },
      { blockId: BlockId.TORCH, count: 6 },
      { blockId: BlockId.APPLE, count: 4 },
      { blockId: BlockId.CRAFTING_TABLE, count: 1 },
      { blockId: BlockId.STICK, count: 4 },
      { blockId: BlockId.GRASS, count: 16 },
      { blockId: BlockId.DIRT, count: 24 },
      { blockId: BlockId.COBBLESTONE, count: 16 },
      { blockId: BlockId.WOOD, count: 12 },
      { blockId: BlockId.PLANKS, count: 24 },
      { blockId: BlockId.SAND, count: 16 },
      { blockId: BlockId.GLASS, count: 12 },
      { blockId: BlockId.COAL_ORE, count: 4 }
    ];
    this.toolDurability.clear();
  }

  setSelectedHotbarIndex(index: number): void {
    const wrapped = ((index % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
    this.selectedHotbarIndex = wrapped;
  }

  cycleHotbarSelection(delta: number): void {
    this.setSelectedHotbarIndex(this.selectedHotbarIndex + delta);
  }

  getSelectedBlockId(): number {
    return this.hotbarBlockIds[this.selectedHotbarIndex] ?? BlockId.DIRT;
  }

  assignBlockToSelectedHotbar(blockId: number): void {
    if (blockId === BlockId.AIR) return;
    this.hotbarBlockIds[this.selectedHotbarIndex] = blockId;
  }

  getCount(blockId: number): number {
    const found = this.slots.find((s) => s.blockId === blockId);
    return found ? found.count : 0;
  }

  addItem(blockId: number, amount = 1): boolean {
    if (blockId === BlockId.AIR || amount <= 0) return false;
    const def = getBlockDefinition(blockId);
    if (!def.collectible && blockId !== BlockId.WATER) return false;

    const existing = this.slots.find((s) => s.blockId === blockId);
    if (existing) {
      existing.count += amount;
    } else {
      this.slots.push({ blockId, count: amount });
    }
    return true;
  }

  consumeItem(blockId: number, amount = 1): boolean {
    if (amount <= 0) return true;
    const existing = this.slots.find((s) => s.blockId === blockId);
    if (!existing || existing.count < amount) {
      return false;
    }
    existing.count -= amount;
    return true;
  }

  damageTool(toolId: number, amount = 1): { broken: boolean; remaining: number | null } {
    const def = getBlockDefinition(toolId);
    const maxDur = def.maxDurability;
    if (!maxDur || this.getCount(toolId) <= 0) {
      return { broken: false, remaining: null };
    }
    const current = this.toolDurability.get(toolId) ?? maxDur;
    const next = current - amount;
    if (next <= 0) {
      this.consumeItem(toolId, 1);
      this.toolDurability.delete(toolId);
      return { broken: true, remaining: 0 };
    }
    this.toolDurability.set(toolId, next);
    return { broken: false, remaining: next };
  }

  getToolDurabilityRatio(toolId: number): number | null {
    const def = getBlockDefinition(toolId);
    const maxDur = def.maxDurability;
    if (!maxDur || this.getCount(toolId) <= 0) {
      return null;
    }
    const current = this.toolDurability.get(toolId);
    if (current === undefined) {
      return 1;
    }
    return Math.max(0, Math.min(1, current / maxDur));
  }

  canCraft(recipe: CraftingRecipe): boolean {
    return recipe.ingredients.every((ing) => this.getCount(ing.blockId) >= ing.count);
  }

  craftRecipe(recipe: CraftingRecipe): boolean {
    if (!this.canCraft(recipe)) {
      return false;
    }
    for (const ing of recipe.ingredients) {
      this.consumeItem(ing.blockId, ing.count);
    }
    this.addItem(recipe.outputId, recipe.outputCount);
    return true;
  }

  serialize(): {
    inventory: InventorySlot[];
    hotbarBlockIds: number[];
    selectedHotbarIndex: number;
  } {
    return {
      inventory: this.slots.map((s) => ({ ...s })),
      hotbarBlockIds: [...this.hotbarBlockIds],
      selectedHotbarIndex: this.selectedHotbarIndex
    };
  }
}
