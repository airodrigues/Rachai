import { describe, expect, it } from "vitest";
import { parseVCard } from "../../src/shared/vcard";

describe("parseVCard", () => {
  it("lê um cartão simples", () => {
    const text = ["BEGIN:VCARD", "VERSION:3.0", "N:Souza;Bia;;;", "FN:Bia Souza", "TEL;TYPE=CELL:+55 21 99876-0002", "END:VCARD"].join("\r\n");
    expect(parseVCard(text)).toEqual([{ name: "Bia Souza", phones: ["+55 21 99876-0002"] }]);
  });

  it("lê vários cartões no mesmo arquivo, com vários telefones", () => {
    const text = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      "FN:Caio",
      "item1.TEL;type=CELL;type=pref:(31) 98765-0004",
      "TEL;TYPE=HOME:(31) 3265-4321",
      "END:VCARD",
      "BEGIN:VCARD",
      "VERSION:4.0",
      "FN:Duda Lima",
      "TEL;VALUE=uri;TYPE=cell:tel:+55-41-98765-0005",
      "END:VCARD",
    ].join("\n");
    expect(parseVCard(text)).toEqual([
      { name: "Caio", phones: ["(31) 98765-0004", "(31) 3265-4321"] },
      { name: "Duda Lima", phones: ["+55-41-98765-0005"] },
    ]);
  });

  it("junta linha dobrada e usa N quando falta FN", () => {
    const text = ["BEGIN:VCARD", "N:Almeida;Fernanda;;;", "TEL:119876", " 50007", "END:VCARD"].join("\r\n");
    expect(parseVCard(text)).toEqual([{ name: "Fernanda Almeida", phones: ["11987650007"] }]);
  });

  it("desfaz escapes e quoted-printable no nome", () => {
    const text = [
      "BEGIN:VCARD",
      "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Jo=C3=A3o da Silva",
      "TEL:11987650008",
      "END:VCARD",
      "BEGIN:VCARD",
      "FN:Padaria\\, Seu Zé",
      "TEL:1132654321",
      "END:VCARD",
    ].join("\n");
    expect(parseVCard(text).map((c) => c.name)).toEqual(["João da Silva", "Padaria, Seu Zé"]);
  });

  it("ignora cartão sem telefone ou sem nome, e telefone repetido", () => {
    const text = [
      "BEGIN:VCARD",
      "FN:Sem Fone",
      "EMAIL:x@y.z",
      "END:VCARD",
      "BEGIN:VCARD",
      "TEL:11987650009",
      "END:VCARD",
      "BEGIN:VCARD",
      "FN:Gui",
      "TEL:11987650010",
      "TEL;TYPE=WORK:11987650010",
      "END:VCARD",
    ].join("\n");
    expect(parseVCard(text)).toEqual([{ name: "Gui", phones: ["11987650010"] }]);
  });

  it("texto que não é vCard devolve lista vazia", () => {
    expect(parseVCard("")).toEqual([]);
    expect(parseVCard("nome,telefone\nBia,2199")).toEqual([]);
  });
});
