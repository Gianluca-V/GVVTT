import type { LightRadius } from "../content";
import type { Size } from "../types";

/** Something for the map that is not a creature. It becomes a token, free to change. */
export interface Prop {
  id: string;
  name: string;
  group: "furniture" | "light" | "nature" | "treasure" | "danger" | "place";
  size: Size;
  color: string;
  /** The drawing of the token until the GM uploads an image. */
  emblem: string;
  light?: LightRadius;
  description: string;
  gmNotes?: string;
  /** Hidden until the GM shows it. */
  hidden?: boolean;
}

const WOOD = "#9a6b43";
const STONE = "#8d8a86";
const IRON = "#7b8794";
const GOLD = "#d9a441";
const LEAF = "#5f9a5b";
const FIRE = "#e8641c";
const MAGIC = "#8f6be0";
const BLOOD = "#c8443c";

export const PROPS: readonly Prop[] = [
  { id: "table", name: "Mesa", group: "furniture", size: "large", color: WOOD, emblem: "table", description: "Una mesa pesada. Volcada, da media cobertura." },
  { id: "chair", name: "Silla", group: "furniture", size: "small", color: WOOD, emblem: "chair", description: "Una silla que cruje." },
  { id: "bed", name: "Cama", group: "furniture", size: "large", color: WOOD, emblem: "bed", description: "Una cama con mantas gastadas." },
  { id: "bookshelf", name: "Biblioteca", group: "furniture", size: "medium", color: WOOD, emblem: "books", description: "Estantes repletos de libros.", gmNotes: "Investigación CD 13: un libro es falso y abre un hueco." },
  { id: "barrel", name: "Barril", group: "furniture", size: "small", color: WOOD, emblem: "barrel", description: "Un barril cerrado. CA 15, 10 PG." },
  { id: "crate", name: "Cajón", group: "furniture", size: "medium", color: WOOD, emblem: "crate", description: "Un cajón clavado. Da media cobertura." },
  { id: "banner", name: "Estandarte", group: "furniture", size: "medium", color: BLOOD, emblem: "banner", description: "Una tela con un escudo de armas." },
  { id: "cart", name: "Carreta", group: "furniture", size: "large", color: WOOD, emblem: "cart", description: "Una carreta de carga." },

  { id: "campfire", name: "Fogata", group: "light", size: "small", color: FIRE, emblem: "flame", light: { bright: 20, dim: 20 }, description: "Un fuego que alguien alimentó hace poco." },
  { id: "torch", name: "Antorcha", group: "light", size: "tiny", color: FIRE, emblem: "torch", light: { bright: 20, dim: 20 }, description: "Una antorcha encendida en la pared." },
  { id: "brazier", name: "Brasero", group: "light", size: "medium", color: FIRE, emblem: "flame", light: { bright: 30, dim: 30 }, description: "Un brasero de hierro lleno de carbones." },
  { id: "candles", name: "Velas", group: "light", size: "tiny", color: GOLD, emblem: "candle", light: { bright: 5, dim: 5 }, description: "Velas a medio consumir." },
  { id: "lantern", name: "Farol", group: "light", size: "tiny", color: GOLD, emblem: "lantern", light: { bright: 30, dim: 30 }, description: "Un farol de aceite." },
  { id: "crystal", name: "Cristal luminoso", group: "light", size: "small", color: MAGIC, emblem: "crystal", light: { bright: 10, dim: 20, color: MAGIC }, description: "Un cristal que late con luz propia." },

  { id: "tree", name: "Árbol", group: "nature", size: "large", color: LEAF, emblem: "tree", description: "Un tronco ancho, que da cobertura." },
  { id: "bush", name: "Arbusto", group: "nature", size: "medium", color: LEAF, emblem: "bush", description: "Follaje denso donde esconderse." },
  { id: "boulder", name: "Roca", group: "nature", size: "large", color: STONE, emblem: "rock", description: "Una roca más alta que una persona." },
  { id: "mushrooms", name: "Hongos", group: "nature", size: "small", color: MAGIC, emblem: "mushroom", description: "Hongos de colores raros.", gmNotes: "Naturaleza CD 12: comestibles, salvo los azules." },
  { id: "well", name: "Pozo", group: "nature", size: "medium", color: STONE, emblem: "water", description: "Un pozo de piedra con agua oscura al fondo." },

  { id: "chest", name: "Cofre", group: "treasure", size: "small", color: GOLD, emblem: "chest", description: "Un cofre con herrajes y una cerradura.", gmNotes: "Cerrado: Juego de manos CD 15 con herramientas de ladrón. Adentro: 2d6 × 10 po." },
  { id: "gold-pile", name: "Montón de oro", group: "treasure", size: "small", color: GOLD, emblem: "coins", description: "Monedas apiladas sin cuidado." },
  { id: "pedestal", name: "Pedestal", group: "treasure", size: "medium", color: STONE, emblem: "gem", description: "Algo brilla sobre un pedestal.", gmNotes: "Quitar el objeto activa una trampa, salvo que se reemplace el peso." },
  { id: "scroll-case", name: "Pergamino", group: "treasure", size: "tiny", color: GOLD, emblem: "scroll", description: "Un pergamino enrollado y lacrado." },
  { id: "key", name: "Llave", group: "treasure", size: "tiny", color: IRON, emblem: "key", description: "Una llave de hierro con dientes raros." },

  { id: "pit-trap", name: "Foso", group: "danger", size: "large", color: BLOOD, emblem: "danger", hidden: true, description: "Un foso abierto en el suelo.", gmNotes: "Percepción CD 15 para verlo. Salvación de Destreza CD 13 o caída de 10 pies: 1d6 contundente." },
  { id: "dart-trap", name: "Trampa de dardos", group: "danger", size: "small", color: BLOOD, emblem: "danger", hidden: true, description: "Agujeros pequeños en la pared.", gmNotes: "Percepción CD 13. Al pisar la baldosa: +6 a impactar, 1d4 perforante y 2d6 de veneno." },
  { id: "bones", name: "Restos", group: "danger", size: "medium", color: STONE, emblem: "skull", description: "Huesos viejos, sin orden.", gmNotes: "Medicina CD 12: murieron por mordeduras." },
  { id: "rune", name: "Runa", group: "danger", size: "medium", color: MAGIC, emblem: "rune", description: "Un símbolo grabado que brilla al acercarse.", gmNotes: "Arcanos CD 14 para saber qué hace. Explota al tocarla: 3d8 de fuerza, Destreza CD 14 mitad." },

  { id: "altar", name: "Altar", group: "place", size: "large", color: STONE, emblem: "altar", description: "Una losa con inscripciones gastadas." },
  { id: "statue", name: "Estatua", group: "place", size: "medium", color: STONE, emblem: "statue", description: "Una figura de piedra que mira hacia la entrada." },
  { id: "portal", name: "Portal", group: "place", size: "large", color: MAGIC, emblem: "portal", light: { bright: 10, dim: 10, color: MAGIC }, description: "Un arco lleno de una luz que gira." },
  { id: "stairs", name: "Escalera", group: "place", size: "large", color: STONE, emblem: "stairs", description: "Escalones que bajan a la oscuridad." },
  { id: "tent", name: "Tienda", group: "place", size: "large", color: LEAF, emblem: "tent", description: "Una tienda de campaña." },
  { id: "lever", name: "Palanca", group: "place", size: "tiny", color: IRON, emblem: "lever", description: "Una palanca trabada por el óxido." },
];
