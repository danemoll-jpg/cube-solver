import { describe, expect, it } from "vitest";
import { applyAlg, invertAlg, piecesHome, reHold, simplifyAlg, solved } from "./sim";

const isSolved = (alg: string) => piecesHome(reHold(applyAlg(solved(), alg)), () => true);

describe("cube simulator", () => {
  it("basic identities", () => {
    for (const f of "RLUDFBMESrludfbxyz") expect(isSolved(`${f} ${f} ${f} ${f}`)).toBe(true);
    expect(isSolved("R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'")).toBe(true);
    expect(isSolved("R U")).toBe(false);
    expect(isSolved("x y z")).toBe(true); // rotations only
  });
  it("wide and slice moves agree with face moves", () => {
    expect(isSolved("r x' L'")).toBe(true); // r = L then x
    expect(isSolved("M x L R'")).toBe(true);
    expect(isSolved("Rw r'")).toBe(true);
  });
  it("inverts and simplifies", () => {
    expect(invertAlg("R U2 F'")).toBe("F U2 R'");
    expect(simplifyAlg("R U U R' R")).toBe("R U2");
    const a = "R U R' F' R U2";
    expect(isSolved(`${a} ${invertAlg(a)}`)).toBe(true);
  });
  it("R moves front stickers up", () => {
    const s = applyAlg(solved(), "R");
    const k = s.find((t) => t.pos.join() === "1,1,0" && t.n.join() === "0,1,0")!;
    expect(k.homeN).toEqual([0, 0, 1]);
  });
});
