export const BlockId = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  WATER: 5,
  WOOD: 6,
  LEAVES: 7,
  PLANKS: 8,
  COBBLESTONE: 9,
  GLASS: 10,
  TALL_GRASS: 11,
  FLOWER: 12,
  COAL_ORE: 13,
  IRON_ORE: 14,
  GOLD_ORE: 15,
  DIAMOND_ORE: 16,
  TORCH: 17,
  RAW_MEAT: 18,
  APPLE: 19,
  WOOD_PICKAXE: 20,
  STONE_PICKAXE: 21,
  IRON_PICKAXE: 22,
  WOOD_AXE: 23,
  STONE_AXE: 24,
  WOOD_SHOVEL: 25,
  WOOD_SWORD: 26,
  STONE_SWORD: 27,
  IRON_SWORD: 28,
  BEDROCK: 29,
  CRAFTING_TABLE: 30,
  FURNACE: 31,
  STICK: 32,
  IRON_INGOT: 33,
  GOLD_INGOT: 34,
  COOKED_MEAT: 35,
  DIAMOND_PICKAXE: 36,
  DIAMOND_SWORD: 37
} as const;

export type BlockTypeId = (typeof BlockId)[keyof typeof BlockId];

export type BlockCategory = 'terrain' | 'building' | 'nature' | 'fluid' | 'ore' | 'food' | 'tool' | 'material';
export type ToolKind = 'pickaxe' | 'axe' | 'shovel' | 'sword';

export interface BlockDefinition {
  id: BlockTypeId;
  name: string;
  solid: boolean;
  transparent: boolean;
  placeable?: boolean;
  unbreakable?: boolean;
  hasGravity?: boolean;
  selectableInHotbar: boolean;
  collectible: boolean;
  dropId: BlockTypeId | null;
  category: BlockCategory;
  colors: {
    top: string;
    side: string;
    bottom: string;
  };
  hardness: number;
  preferredTool?: ToolKind;
  minToolTier?: number; // 0 = mão, 1 = madeira, 2 = pedra, 3 = ferro, 4 = diamante
  toolKind?: ToolKind;
  toolTier?: number;
  maxDurability?: number;
  miningSpeed?: number;
  attackDamage?: number;
  foodHunger?: number;
  foodHealth?: number;
  icon?: string;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  category: 'craft' | 'smelt';
  outputId: BlockTypeId;
  outputCount: number;
  ingredients: ReadonlyArray<{ blockId: BlockTypeId; count: number }>;
}

export const CHUNK_SIZE_X = 16;
export const CHUNK_SIZE_Z = 16;
export const WORLD_HEIGHT = 48;
export const SEA_LEVEL = 14;
export const GRAVITY = 28.0;
export const JUMP_VELOCITY = 9.2;
export const WALK_SPEED = 5.4;
export const SPRINT_SPEED = 8.6;
export const REACH_DISTANCE = 6.0;
export const HOTBAR_SIZE = 9;

export const BLOCK_DEFINITIONS: Record<BlockTypeId, BlockDefinition> = {
  [BlockId.AIR]: {
    id: BlockId.AIR,
    name: 'Ar',
    solid: false,
    transparent: true,
    placeable: false,
    selectableInHotbar: false,
    collectible: false,
    dropId: null,
    category: 'terrain',
    colors: { top: '#000000', side: '#000000', bottom: '#000000' },
    hardness: 0
  },
  [BlockId.GRASS]: {
    id: BlockId.GRASS,
    name: 'Grama',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.DIRT,
    category: 'terrain',
    colors: { top: '#5fb83b', side: '#835a38', bottom: '#724d2f' },
    hardness: 0.65,
    preferredTool: 'shovel'
  },
  [BlockId.DIRT]: {
    id: BlockId.DIRT,
    name: 'Terra',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.DIRT,
    category: 'terrain',
    colors: { top: '#835a38', side: '#835a38', bottom: '#724d2f' },
    hardness: 0.55,
    preferredTool: 'shovel'
  },
  [BlockId.STONE]: {
    id: BlockId.STONE,
    name: 'Pedra',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.COBBLESTONE,
    category: 'terrain',
    colors: { top: '#85898f', side: '#7d8187', bottom: '#6f737a' },
    hardness: 1.8,
    preferredTool: 'pickaxe',
    minToolTier: 1
  },
  [BlockId.SAND]: {
    id: BlockId.SAND,
    name: 'Areia',
    solid: true,
    transparent: false,
    placeable: true,
    hasGravity: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.SAND,
    category: 'terrain',
    colors: { top: '#e7d694', side: '#dbc77f', bottom: '#cab468' },
    hardness: 0.5,
    preferredTool: 'shovel'
  },
  [BlockId.WATER]: {
    id: BlockId.WATER,
    name: 'Água',
    solid: false,
    transparent: true,
    placeable: true,
    selectableInHotbar: true,
    collectible: false,
    dropId: null,
    category: 'fluid',
    colors: { top: '#2b88e6', side: '#2475c7', bottom: '#1c60a6' },
    hardness: 0
  },
  [BlockId.WOOD]: {
    id: BlockId.WOOD,
    name: 'Madeira de Árvore',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.WOOD,
    category: 'nature',
    colors: { top: '#b08652', side: '#664324', bottom: '#9e7442' },
    hardness: 1.4,
    preferredTool: 'axe'
  },
  [BlockId.LEAVES]: {
    id: BlockId.LEAVES,
    name: 'Folhas',
    solid: true,
    transparent: true,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.LEAVES,
    category: 'nature',
    colors: { top: '#43a02d', side: '#398c25', bottom: '#2f751d' },
    hardness: 0.25
  },
  [BlockId.PLANKS]: {
    id: BlockId.PLANKS,
    name: 'Tábuas',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.PLANKS,
    category: 'building',
    colors: { top: '#c49456', side: '#b8884c', bottom: '#a6783e' },
    hardness: 1.1,
    preferredTool: 'axe'
  },
  [BlockId.COBBLESTONE]: {
    id: BlockId.COBBLESTONE,
    name: 'Pedregulho',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.COBBLESTONE,
    category: 'building',
    colors: { top: '#74787e', side: '#686c72', bottom: '#5b5f65' },
    hardness: 1.9,
    preferredTool: 'pickaxe',
    minToolTier: 1
  },
  [BlockId.GLASS]: {
    id: BlockId.GLASS,
    name: 'Vidro',
    solid: true,
    transparent: true,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.GLASS,
    category: 'building',
    colors: { top: '#d6f2ff', side: '#bfe8fc', bottom: '#aedcf2' },
    hardness: 0.35
  },
  [BlockId.TALL_GRASS]: {
    id: BlockId.TALL_GRASS,
    name: 'Mato Alto',
    solid: false,
    transparent: true,
    placeable: true,
    selectableInHotbar: false,
    collectible: true,
    dropId: BlockId.TALL_GRASS,
    category: 'nature',
    colors: { top: '#63b837', side: '#529e2c', bottom: '#448523' },
    hardness: 0.1
  },
  [BlockId.FLOWER]: {
    id: BlockId.FLOWER,
    name: 'Flor Silvestre',
    solid: false,
    transparent: true,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.FLOWER,
    category: 'nature',
    colors: { top: '#f5d538', side: '#e34b4b', bottom: '#448523' },
    hardness: 0.1
  },
  [BlockId.COAL_ORE]: {
    id: BlockId.COAL_ORE,
    name: 'Carvão',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.COAL_ORE,
    category: 'ore',
    colors: { top: '#4a4e54', side: '#23262b', bottom: '#3c4047' },
    hardness: 2.2,
    preferredTool: 'pickaxe',
    minToolTier: 1
  },
  [BlockId.IRON_ORE]: {
    id: BlockId.IRON_ORE,
    name: 'Minério de Ferro',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.IRON_ORE,
    category: 'ore',
    colors: { top: '#9c8674', side: '#d4b396', bottom: '#767a80' },
    hardness: 2.8,
    preferredTool: 'pickaxe',
    minToolTier: 2
  },
  [BlockId.GOLD_ORE]: {
    id: BlockId.GOLD_ORE,
    name: 'Minério de Ouro',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.GOLD_ORE,
    category: 'ore',
    colors: { top: '#bfa13b', side: '#facc15', bottom: '#767a80' },
    hardness: 3.1,
    preferredTool: 'pickaxe',
    minToolTier: 3
  },
  [BlockId.DIAMOND_ORE]: {
    id: BlockId.DIAMOND_ORE,
    name: 'Diamante',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.DIAMOND_ORE,
    category: 'ore',
    colors: { top: '#38bdf8', side: '#22d3ee', bottom: '#686c73' },
    hardness: 4.0,
    preferredTool: 'pickaxe',
    minToolTier: 3
  },
  [BlockId.TORCH]: {
    id: BlockId.TORCH,
    name: 'Tocha',
    solid: false,
    transparent: true,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.TORCH,
    category: 'building',
    colors: { top: '#fde047', side: '#92400e', bottom: '#78350f' },
    hardness: 0.1,
    icon: '🔥'
  },
  [BlockId.RAW_MEAT]: {
    id: BlockId.RAW_MEAT,
    name: 'Carne Crua',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.RAW_MEAT,
    category: 'food',
    colors: { top: '#dc2626', side: '#991b1b', bottom: '#7f1d1d' },
    hardness: 0,
    foodHunger: 3,
    foodHealth: 1,
    icon: '🥩'
  },
  [BlockId.APPLE]: {
    id: BlockId.APPLE,
    name: 'Maçã',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.APPLE,
    category: 'food',
    colors: { top: '#ef4444', side: '#b91c1c', bottom: '#991b1b' },
    hardness: 0,
    foodHunger: 4,
    foodHealth: 2,
    icon: '🍎'
  },
  [BlockId.WOOD_PICKAXE]: {
    id: BlockId.WOOD_PICKAXE,
    name: 'Picareta Madeira',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#c28f52', side: '#7c5230', bottom: '#5c3b1e' },
    hardness: 0,
    toolKind: 'pickaxe',
    toolTier: 1,
    maxDurability: 60,
    miningSpeed: 3.0,
    attackDamage: 3,
    icon: '⛏️'
  },
  [BlockId.STONE_PICKAXE]: {
    id: BlockId.STONE_PICKAXE,
    name: 'Picareta Pedra',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#9ca3af', side: '#6b7280', bottom: '#4b5563' },
    hardness: 0,
    toolKind: 'pickaxe',
    toolTier: 2,
    maxDurability: 132,
    miningSpeed: 4.8,
    attackDamage: 4,
    icon: '⛏️'
  },
  [BlockId.IRON_PICKAXE]: {
    id: BlockId.IRON_PICKAXE,
    name: 'Picareta Ferro',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#e2e8f0', side: '#94a3b8', bottom: '#64748b' },
    hardness: 0,
    toolKind: 'pickaxe',
    toolTier: 3,
    maxDurability: 251,
    miningSpeed: 7.0,
    attackDamage: 5,
    icon: '⛏️'
  },
  [BlockId.WOOD_AXE]: {
    id: BlockId.WOOD_AXE,
    name: 'Machado Madeira',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#c28f52', side: '#78350f', bottom: '#5c3b1e' },
    hardness: 0,
    toolKind: 'axe',
    toolTier: 1,
    maxDurability: 60,
    miningSpeed: 3.2,
    attackDamage: 4,
    icon: '🪓'
  },
  [BlockId.STONE_AXE]: {
    id: BlockId.STONE_AXE,
    name: 'Machado Pedra',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#9ca3af', side: '#4b5563', bottom: '#374151' },
    hardness: 0,
    toolKind: 'axe',
    toolTier: 2,
    maxDurability: 132,
    miningSpeed: 5.0,
    attackDamage: 5,
    icon: '🪓'
  },
  [BlockId.WOOD_SHOVEL]: {
    id: BlockId.WOOD_SHOVEL,
    name: 'Pá de Madeira',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#d6a468', side: '#855830', bottom: '#5c3b1e' },
    hardness: 0,
    toolKind: 'shovel',
    toolTier: 1,
    maxDurability: 60,
    miningSpeed: 3.5,
    attackDamage: 2,
    icon: '🥄'
  },
  [BlockId.WOOD_SWORD]: {
    id: BlockId.WOOD_SWORD,
    name: 'Espada Madeira',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#d6a468', side: '#926030', bottom: '#5c3b1e' },
    hardness: 0,
    toolKind: 'sword',
    toolTier: 1,
    maxDurability: 60,
    miningSpeed: 1.5,
    attackDamage: 5,
    icon: '🗡️'
  },
  [BlockId.STONE_SWORD]: {
    id: BlockId.STONE_SWORD,
    name: 'Espada Pedra',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#cbd5e1', side: '#64748b', bottom: '#475569' },
    hardness: 0,
    toolKind: 'sword',
    toolTier: 2,
    maxDurability: 132,
    miningSpeed: 1.5,
    attackDamage: 7,
    icon: '⚔️'
  },
  [BlockId.IRON_SWORD]: {
    id: BlockId.IRON_SWORD,
    name: 'Espada Ferro',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#f8fafc', side: '#94a3b8', bottom: '#475569' },
    hardness: 0,
    toolKind: 'sword',
    toolTier: 3,
    maxDurability: 251,
    miningSpeed: 1.5,
    attackDamage: 10,
    icon: '⚔️'
  },
  [BlockId.BEDROCK]: {
    id: BlockId.BEDROCK,
    name: 'Rocha Matriz (Bedrock)',
    solid: true,
    transparent: false,
    placeable: false,
    unbreakable: true,
    selectableInHotbar: false,
    collectible: false,
    dropId: null,
    category: 'terrain',
    colors: { top: '#2b2d31', side: '#1f2023', bottom: '#17181a' },
    hardness: 9999
  },
  [BlockId.CRAFTING_TABLE]: {
    id: BlockId.CRAFTING_TABLE,
    name: 'Bancada de Trabalho',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.CRAFTING_TABLE,
    category: 'building',
    colors: { top: '#b88346', side: '#8d5d2f', bottom: '#7a4e26' },
    hardness: 1.2,
    preferredTool: 'axe',
    icon: '🧰'
  },
  [BlockId.FURNACE]: {
    id: BlockId.FURNACE,
    name: 'Fornalha',
    solid: true,
    transparent: false,
    placeable: true,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.FURNACE,
    category: 'building',
    colors: { top: '#6d7178', side: '#585c63', bottom: '#4c5056' },
    hardness: 2.0,
    preferredTool: 'pickaxe',
    minToolTier: 1,
    icon: '♨️'
  },
  [BlockId.STICK]: {
    id: BlockId.STICK,
    name: 'Graveto',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: false,
    collectible: true,
    dropId: BlockId.STICK,
    category: 'material',
    colors: { top: '#a87640', side: '#85592b', bottom: '#6b451f' },
    hardness: 0,
    icon: '🪵'
  },
  [BlockId.IRON_INGOT]: {
    id: BlockId.IRON_INGOT,
    name: 'Lingote de Ferro',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: false,
    collectible: true,
    dropId: BlockId.IRON_INGOT,
    category: 'material',
    colors: { top: '#e2e8f0', side: '#cbd5e1', bottom: '#94a3b8' },
    hardness: 0,
    icon: '⬜'
  },
  [BlockId.GOLD_INGOT]: {
    id: BlockId.GOLD_INGOT,
    name: 'Lingote de Ouro',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: false,
    collectible: true,
    dropId: BlockId.GOLD_INGOT,
    category: 'material',
    colors: { top: '#fde047', side: '#eab308', bottom: '#ca8a04' },
    hardness: 0,
    icon: '🟨'
  },
  [BlockId.COOKED_MEAT]: {
    id: BlockId.COOKED_MEAT,
    name: 'Carne Assada',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: BlockId.COOKED_MEAT,
    category: 'food',
    colors: { top: '#92400e', side: '#78350f', bottom: '#451a03' },
    hardness: 0,
    foodHunger: 8,
    foodHealth: 5,
    icon: '🍖'
  },
  [BlockId.DIAMOND_PICKAXE]: {
    id: BlockId.DIAMOND_PICKAXE,
    name: 'Picareta Diamante',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#22d3ee', side: '#06b6d4', bottom: '#0e7490' },
    hardness: 0,
    toolKind: 'pickaxe',
    toolTier: 4,
    maxDurability: 500,
    miningSpeed: 9.5,
    attackDamage: 6,
    icon: '⛏️'
  },
  [BlockId.DIAMOND_SWORD]: {
    id: BlockId.DIAMOND_SWORD,
    name: 'Espada Diamante',
    solid: false,
    transparent: false,
    placeable: false,
    selectableInHotbar: true,
    collectible: true,
    dropId: null,
    category: 'tool',
    colors: { top: '#67e8f9', side: '#06b6d4', bottom: '#0e7490' },
    hardness: 0,
    toolKind: 'sword',
    toolTier: 4,
    maxDurability: 500,
    miningSpeed: 1.6,
    attackDamage: 14,
    icon: '⚔️'
  }
};

export const CRAFTING_RECIPES: ReadonlyArray<CraftingRecipe> = [
  {
    id: 'planks',
    name: 'Tábuas (x4)',
    category: 'craft',
    outputId: BlockId.PLANKS,
    outputCount: 4,
    ingredients: [{ blockId: BlockId.WOOD, count: 1 }]
  },
  {
    id: 'sticks',
    name: 'Gravetos (x4)',
    category: 'craft',
    outputId: BlockId.STICK,
    outputCount: 4,
    ingredients: [{ blockId: BlockId.PLANKS, count: 2 }]
  },
  {
    id: 'crafting_table',
    name: 'Bancada de Trabalho',
    category: 'craft',
    outputId: BlockId.CRAFTING_TABLE,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.PLANKS, count: 4 }]
  },
  {
    id: 'furnace',
    name: 'Fornalha',
    category: 'craft',
    outputId: BlockId.FURNACE,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.COBBLESTONE, count: 8 }]
  },
  {
    id: 'torch',
    name: 'Tocha (x4)',
    category: 'craft',
    outputId: BlockId.TORCH,
    outputCount: 4,
    ingredients: [
      { blockId: BlockId.STICK, count: 1 },
      { blockId: BlockId.COAL_ORE, count: 1 }
    ]
  },
  {
    id: 'wood_pickaxe',
    name: 'Picareta de Madeira',
    category: 'craft',
    outputId: BlockId.WOOD_PICKAXE,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.PLANKS, count: 3 },
      { blockId: BlockId.STICK, count: 2 }
    ]
  },
  {
    id: 'stone_pickaxe',
    name: 'Picareta de Pedra',
    category: 'craft',
    outputId: BlockId.STONE_PICKAXE,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.COBBLESTONE, count: 3 },
      { blockId: BlockId.STICK, count: 2 }
    ]
  },
  {
    id: 'iron_pickaxe',
    name: 'Picareta de Ferro',
    category: 'craft',
    outputId: BlockId.IRON_PICKAXE,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.IRON_INGOT, count: 3 },
      { blockId: BlockId.STICK, count: 2 }
    ]
  },
  {
    id: 'diamond_pickaxe',
    name: 'Picareta de Diamante',
    category: 'craft',
    outputId: BlockId.DIAMOND_PICKAXE,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.DIAMOND_ORE, count: 3 },
      { blockId: BlockId.STICK, count: 2 }
    ]
  },
  {
    id: 'wood_axe',
    name: 'Machado de Madeira',
    category: 'craft',
    outputId: BlockId.WOOD_AXE,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.PLANKS, count: 3 },
      { blockId: BlockId.STICK, count: 2 }
    ]
  },
  {
    id: 'stone_axe',
    name: 'Machado de Pedra',
    category: 'craft',
    outputId: BlockId.STONE_AXE,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.COBBLESTONE, count: 3 },
      { blockId: BlockId.STICK, count: 2 }
    ]
  },
  {
    id: 'wood_shovel',
    name: 'Pá de Madeira',
    category: 'craft',
    outputId: BlockId.WOOD_SHOVEL,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.PLANKS, count: 1 },
      { blockId: BlockId.STICK, count: 2 }
    ]
  },
  {
    id: 'wood_sword',
    name: 'Espada de Madeira',
    category: 'craft',
    outputId: BlockId.WOOD_SWORD,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.PLANKS, count: 2 },
      { blockId: BlockId.STICK, count: 1 }
    ]
  },
  {
    id: 'stone_sword',
    name: 'Espada de Pedra',
    category: 'craft',
    outputId: BlockId.STONE_SWORD,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.COBBLESTONE, count: 2 },
      { blockId: BlockId.STICK, count: 1 }
    ]
  },
  {
    id: 'iron_sword',
    name: 'Espada de Ferro',
    category: 'craft',
    outputId: BlockId.IRON_SWORD,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.IRON_INGOT, count: 2 },
      { blockId: BlockId.STICK, count: 1 }
    ]
  },
  {
    id: 'diamond_sword',
    name: 'Espada de Diamante',
    category: 'craft',
    outputId: BlockId.DIAMOND_SWORD,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.DIAMOND_ORE, count: 2 },
      { blockId: BlockId.STICK, count: 1 }
    ]
  },
  // Receitas de Fornalha (Fundição e Cozimento)
  {
    id: 'smelt_iron',
    name: 'Fundir Lingote de Ferro',
    category: 'smelt',
    outputId: BlockId.IRON_INGOT,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.IRON_ORE, count: 1 },
      { blockId: BlockId.COAL_ORE, count: 1 }
    ]
  },
  {
    id: 'smelt_gold',
    name: 'Fundir Lingote de Ouro',
    category: 'smelt',
    outputId: BlockId.GOLD_INGOT,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.GOLD_ORE, count: 1 },
      { blockId: BlockId.COAL_ORE, count: 1 }
    ]
  },
  {
    id: 'cook_meat',
    name: 'Assar Carne (Fornalha)',
    category: 'smelt',
    outputId: BlockId.COOKED_MEAT,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.RAW_MEAT, count: 1 },
      { blockId: BlockId.COAL_ORE, count: 1 }
    ]
  }
];

export const PLACEABLE_BLOCKS: BlockTypeId[] = Object.values(BLOCK_DEFINITIONS)
  .filter((def) => def.selectableInHotbar)
  .map((def) => def.id);

export function getBlockDefinition(blockId: number): BlockDefinition {
  if (blockId in BLOCK_DEFINITIONS) {
    return BLOCK_DEFINITIONS[blockId as BlockTypeId];
  }
  return BLOCK_DEFINITIONS[BlockId.AIR];
}

export function isBlockSolid(blockId: number): boolean {
  return getBlockDefinition(blockId).solid;
}

export function isBlockTransparent(blockId: number): boolean {
  return getBlockDefinition(blockId).transparent;
}

export function isBlockUnbreakable(blockId: number): boolean {
  return getBlockDefinition(blockId).unbreakable === true;
}

export function isBlockAffectedByGravity(blockId: number): boolean {
  return getBlockDefinition(blockId).hasGravity === true;
}

export function isItemPlaceable(blockId: number): boolean {
  const def = getBlockDefinition(blockId);
  return def.placeable !== false && def.id !== BlockId.AIR;
}

export function isItemFood(blockId: number): boolean {
  const def = getBlockDefinition(blockId);
  return def.category === 'food' && (def.foodHunger ?? 0) > 0;
}

export function getItemAttackDamage(itemId: number): number {
  const def = getBlockDefinition(itemId);
  return def.attackDamage ?? 2;
}

export function getMiningDurationSeconds(blockId: number, equippedItemId: number): number {
  const blockDef = getBlockDefinition(blockId);
  if (blockDef.unbreakable) return Number.POSITIVE_INFINITY;
  if (blockDef.hardness <= 0) return 0.08;
  const toolDef = getBlockDefinition(equippedItemId);
  let speed = 1.0;
  if (toolDef.toolKind && blockDef.preferredTool === toolDef.toolKind) {
    speed = toolDef.miningSpeed ?? 2.5;
  }
  return Math.max(0.12, blockDef.hardness / speed);
}

export function canHarvestBlock(blockId: number, equippedItemId: number): boolean {
  const blockDef = getBlockDefinition(blockId);
  if (blockDef.unbreakable) return false;
  const reqTier = blockDef.minToolTier ?? 0;
  if (reqTier <= 0) return true;
  const toolDef = getBlockDefinition(equippedItemId);
  if (blockDef.preferredTool && toolDef.toolKind !== blockDef.preferredTool) {
    return false;
  }
  return (toolDef.toolTier ?? 0) >= reqTier;
}
