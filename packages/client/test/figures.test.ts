import { SPANISH_BESTIARY } from "@gvvtt/rules/bestiary";
import { ORIGINAL_CREATURES, PROP_CATEGORIES } from "@gvvtt/rules/workshop";
import {
  Bone,
  BoxGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from "three";
import { describe, expect, it } from "vitest";
import { standUp } from "../src/map/figures";
import { arrange, BASE, Furniture } from "../src/map/furnish";
import { boxOf } from "../src/models";
import { CREATURE_SHELVES, isWithin, shelfOf } from "../src/prep/creatures";
import { newCreatureCommand } from "../src/prep/place";
import { shotOfLook } from "../src/prep/shots";
import { isFigure, type SeenScene, type SeenToken } from "../src/table/model";

const monsters = [...SPANISH_BESTIARY, ...ORIGINAL_CREATURES];

const token = (more: Partial<SeenToken>): SeenToken => ({
  ...{ id: "a", sceneId: "cave", name: "A", size: "medium", color: "#884422", hidden: false },
  ...{ conditions: [], position: { x: 2, y: 3, elevation: 0 } },
  ...more,
});

describe("the shelves of the bestiary", () => {
  it("has a place for every kind of creature, and no empty shelf", () => {
    const shelves = Object.values(CREATURE_SHELVES).flat();
    expect(new Set(monsters.map(shelfOf))).toEqual(new Set(shelves));
  });

  it("sorts by the kind, whatever comes after it", () => {
    const kinds = {
      "Dragón (cromático)": "chromatic",
      Dragón: "dragons",
      "Enjambre de muertos vivientes Diminutos": "swarms",
      "Constructo (enjambre)": "swarms",
      "Humanoide (mago)": "humanoids",
      "Feérico (trasgo)": "goblinoids",
      "Muerto viviente (clérigo)": "undead",
      "Infernal (demonio)": "demons",
      Constructo: "constructs",
    };
    for (const [creatureType, shelf] of Object.entries(kinds)) {
      expect(shelfOf({ creatureType })).toBe(shelf);
    }
  });

  it("filters by challenge, with one end, both, or the wrong way round", () => {
    const kept = (from?: number, to?: number) => [0, 0.25, 1, 5].filter((cr) => isWithin(cr, from, to));
    expect(kept()).toEqual([0, 0.25, 1, 5]);
    expect(kept(0.25)).toEqual([0.25, 1, 5]);
    expect(kept(undefined, 0)).toEqual([0]);
    expect(kept(0.25, 1)).toEqual([0.25, 1]);
    expect(kept(1, 0.25)).toEqual([0.25, 1]);
  });
});

describe("figures", () => {
  it("knows somebody from something", () => {
    for (const { model } of monsters) expect(isFigure({ model: model ?? "" })).toBe(true);
    for (const { group, props } of PROP_CATEGORIES) {
      for (const { id } of props) expect(isFigure({ model: id })).toBe(group === "people");
    }
  });

  it("gives the token of a creature its model", () => {
    const scene = { id: "cave", columns: 10, rows: 10 } as SeenScene;
    const command = newCreatureCommand(scene, [], { ...monsters[0]!, id: "x" }, { x: 0, y: 0 });
    if (command.type !== "entity.create-many") throw new Error("Expected several");
    expect(command.entities[1]?.data).toMatchObject({ model: monsters[0]!.model, hidden: true });
  });

  it("stands on its base in 3D, at the scale of its size, and is a round token in 2D", () => {
    for (const [size, scale] of [["tiny", 0.5], ["medium", 1], ["huge", 3]] as const) {
      const [standing] = arrange([token({ model: "creature-wolf", size })]);
      expect(standing).toMatchObject({ scale, z: BASE, isFigure: true });
    }
    expect(arrange([token({ model: "creature-wolf" })], false)).toEqual([]);
    expect(arrange([token({ model: "table" })], false)).toHaveLength(1);
  });

  it("draws at once the ones that are the same, whatever the color of their tokens", () => {
    const wolves = ["#111111", "#eeeeee"].map((color, x) =>
      token({ id: color, color, model: "creature-wolf", position: { x, y: 0, elevation: 0 } }),
    );
    const furniture = new Furniture();
    furniture.put(arrange(wolves));
    for (const mesh of furniture.children) expect(mesh).toMatchObject({ count: 2 });
    furniture.dispose();
  });

  it("does not let a candle climb on somebody", () => {
    const candle = token({ id: "b", model: "candle", size: "tiny" });
    const standings = arrange([token({ model: "creature-ogre", size: "large" }), candle]);
    expect(standings.find(({ token: { id } }) => id === "b")?.z).toBe(0);
  });

  it("lies down whoever has no hit points", () => {
    expect(arrange([token({ model: "creature-wolf", health: "down" })])[0]?.isDown).toBe(true);
  });

  it("fits an uploaded model in a square, on the floor, wherever it was made", () => {
    const model = new Group();
    const part = new Mesh(new BoxGeometry(100, 300, 50), new MeshStandardMaterial());
    part.position.set(900, 40, -70);
    model.add(part);
    model.scale.setScalar(0.3);
    const { min, max } = boxOf(standUp(model));
    expect(min.y).toBeCloseTo(0);
    expect(max.y).toBeCloseTo(1.25);
    expect(min.x + max.x).toBeCloseTo(0);
    expect(max.x - min.x).toBeCloseTo(1.25 / 3);
  });

  it("keeps the faces of a mirrored part looking outwards", () => {
    const part = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    part.scale.set(-1, 1, 1);
    const shape = standUp(part).own?.[0]?.shape;
    const [place, normal, order] = [
      shape!.getAttribute("position"),
      shape!.getAttribute("normal"),
      shape!.index!,
    ];
    const at = (index: number) => [place.getX(index), place.getY(index) - 0.425, place.getZ(index)];
    const [a, b, c] = [0, 1, 2].map((corner) => at(order.getX(corner))) as [number[], number[], number[]];
    const [u, v] = [b, c].map((point) => point.map((value, axis) => value - a[axis]!)) as [number[], number[]];
    const facing = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const away = a.map((value, axis) => value + b[axis]! + c[axis]!);
    expect(facing.reduce((sum, value, axis) => sum + value * away[axis]!, 0)).toBeGreaterThan(0);
    const first = order.getX(0);
    const lit = [normal.getX(first), normal.getY(first), normal.getZ(first)];
    expect(lit.reduce((sum, value, axis) => sum + value * away[axis]!, 0)).toBeGreaterThan(0);
  });

  it("freezes the bones in the pose that they have", () => {
    const shape = new BoxGeometry(1, 1, 1);
    const { count } = shape.getAttribute("position");
    shape.setAttribute("skinIndex", new Uint16BufferAttribute(new Uint16Array(count * 4), 4));
    shape.setAttribute(
      "skinWeight",
      new Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4),
    );
    const body = new SkinnedMesh(shape, new MeshStandardMaterial());
    const bone = new Bone();
    body.add(bone);
    body.bind(new Skeleton([bone]));
    bone.scale.set(1, 4, 1);
    const { min, max } = boxOf(standUp(body));
    expect((max.y - min.y) / (max.x - min.x)).toBeCloseTo(4);
  });

  it("takes one picture for each look", () => {
    const figure = { assetId: `${"a".repeat(64)}.glb`, scale: 2, turn: 90 };
    expect(shotOfLook({})).toBeUndefined();
    expect(shotOfLook({ model: "npc-king" })?.key).toBe("npc-king");
    const { key } = shotOfLook({ model: "npc-king", figure }) ?? {};
    expect(key).not.toBe("npc-king");
    // Its size on the map does not change its portrait, and its turn does.
    expect(shotOfLook({ model: "npc-king", figure: { ...figure, scale: 1 } })?.key).toBe(key);
    expect(shotOfLook({ model: "npc-king", figure: { ...figure, turn: 0 } })?.key).not.toBe(key);
  });
});
