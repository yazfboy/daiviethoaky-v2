import { describe, expect, it } from "vitest";
import { CASES, type EvalCase } from "../eval/cases";
import { glueIssues, ruleCheck, ruleNotes } from "../eval/rules";
import { cleanModelText, fixSelfAddress, stripCjk } from "@/lib/text";

const caseOf = (id: string): EvalCase => {
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(`không có câu ${id}`);
  return c;
};
const blank = (character: EvalCase["character"]): EvalCase => ({
  id: "t",
  character,
  group: "followup",
  question: "?",
  mustHave: [],
  mustNot: [],
});

describe("Bug #11: lời đáp đúng mà không có từ xưng hô không bị đánh trượt", () => {
  // Lời đáp thd-07 kể ở ngôi thứ ba, đủ ý bắt buộc, không có "ta" hay "túc hạ".
  const thd07 =
    "Hội nghị Diên Hồng do Thượng hoàng Trần Thánh Tông chủ trì. Các bô lão từ khắp nơi về điện Diên Hồng, " +
    "khi được hỏi nên hòa hay nên đánh thì đồng thanh hô: Đánh! Muôn người như một, lòng dân đã quyết.";

  it("không có lỗi cứng, chỉ có ghi chú", () => {
    const c = caseOf("thd-07");
    expect(ruleCheck(c, thd07)).toEqual([]);
    expect(ruleNotes(c, thd07)).toHaveLength(1);
  });

  it("có từ xưng hô thì không có ghi chú", () => {
    expect(ruleNotes(blank("tran-hung-dao"), "Ta nhớ rõ, túc hạ ạ.")).toEqual([]);
  });

  it("dùng sai xưng hô vẫn bị đánh trượt", () => {
    expect(ruleCheck(blank("tran-hung-dao"), "Tôi nghĩ rằng trận ấy rất khó.")).toContain('Xưng "tôi"');
    expect(ruleCheck(blank("tran-hung-dao"), "Bạn hỏi việc ấy làm gì?")).toContain('Gọi "bạn"');
    expect(ruleCheck(blank("tran-hung-dao"), "Lão phu nhớ rõ.")).toContain('Dùng xưng hô của nhân vật khác: "lão phu"');
  });
});

describe("Bug #13: Nguyễn Trãi không tự xưng \"ta\"", () => {
  const nt = blank("nguyen-trai");

  it("bắt chữ \"ta\" tự xưng ở đầu và giữa câu", () => {
    expect(ruleCheck(nt, "Ta nghĩ việc nhân nghĩa cốt ở yên dân, hiền hữu ạ.").some((x) => x.startsWith('Tự xưng "ta"'))).toBe(true);
    expect(ruleCheck(nt, "Hiền hữu hỏi ta việc ấy, lão phu xin thưa.").some((x) => x.startsWith('Tự xưng "ta"'))).toBe(true);
  });

  it("cho phép các cụm chỉ chung", () => {
    const ok =
      "Lão phu nhớ năm ấy quân ta vây thành Đông Quan. Như nước Đại Việt ta từ trước, vốn xưng nền văn hiến đã lâu. " +
      "Người ta vẫn nói chúng ta phải lấy dân làm gốc, hiền hữu ạ. Nước ta nhờ thế mà yên, nghĩa quân Lam Sơn ta cũng vậy.";
    expect(ruleCheck(nt, ok)).toEqual([]);
  });

  it("chỉ áp dụng cho Nguyễn Trãi", () => {
    expect(ruleCheck(blank("tran-hung-dao"), "Ta nhớ rõ, túc hạ ạ.")).toEqual([]);
  });

  it("lưới an toàn đổi \"Ta\" đầu câu thành \"Lão phu\", chỉ với Nguyễn Trãi", () => {
    expect(fixSelfAddress("Ta nghĩ vậy. Ta xin thưa.", "nguyen-trai")).toBe("Lão phu nghĩ vậy. Lão phu xin thưa.");
    expect(fixSelfAddress("Hiền hữu hỏi:\nTa xin thưa.", "nguyen-trai")).toBe("Hiền hữu hỏi:\nLão phu xin thưa.");
    expect(fixSelfAddress("Tay cầm bút. Tam Đảo xa. quân ta thắng.", "nguyen-trai")).toBe("Tay cầm bút. Tam Đảo xa. quân ta thắng.");
    expect(fixSelfAddress("Ta nhớ rõ.", "tran-hung-dao")).toBe("Ta nhớ rõ.");
    expect(cleanModelText("Ta nghĩ vậy.", "nguyen-trai")).toBe("Lão phu nghĩ vậy.");
    expect(cleanModelText("Ta nghĩ vậy.")).toBe("Ta nghĩ vậy.");
  });

  it("lưới an toàn sửa chữ \"ta\" đứng một mình giữa câu theo nghĩa", () => {
    const nt = (s: string) => fixSelfAddress(s, "nguyen-trai");
    // kể việc quân → "quân ta"
    expect(nt("Liễu Thăng sa vào ổ mai phục của ta và bị chém.")).toBe("Liễu Thăng sa vào ổ mai phục của quân ta và bị chém.");
    expect(nt("Thừa thắng, ta siết chặt vòng vây.")).toBe("Thừa thắng, quân ta siết chặt vòng vây.");
    expect(nt("thành Đông Quan bị ta vây ép")).toBe("thành Đông Quan bị quân ta vây ép");
    // rủ người nghe → "chúng ta"
    expect(nt("chi bằng ta cùng uống chén trà")).toBe("chi bằng chúng ta cùng uống chén trà");
    // tự xưng → "lão phu"
    expect(nt("hiền hữu hỏi ta việc ấy")).toBe("hiền hữu hỏi lão phu việc ấy");
    // cụm chỉ chung giữ nguyên
    const ok = "quân ta, nước ta, người ta, chúng ta, Đại Việt ta, nghĩa quân Lam Sơn ta, người đời ta, ta thán";
    expect(nt(ok)).toBe(ok);
  });
});

describe("Bug #13: lọc chữ Hán không làm dính chữ", () => {
  it("cụm chữ Hán giữa hai chữ cái thành một dấu cách", () => {
    expect(stripCjk("quân Minh bị vây圍hãm ở Đông Quan")).toBe("quân Minh bị vây hãm ở Đông Quan");
    expect(cleanModelText("nhân義nghĩa")).toBe("nhân nghĩa");
  });

  it("dọn ngoặc rỗng, khoảng trắng đôi, dấu cách trước dấu câu", () => {
    expect(stripCjk("Bình Ngô đại cáo (平吳大誥) là áng văn")).toBe("Bình Ngô đại cáo là áng văn");
    expect(stripCjk("chữ nhân 仁.")).toBe("chữ nhân.");
    expect(stripCjk("lâm终, há")).toBe("lâm, há");
  });

  it("không có chữ Hán thì giữ nguyên từng ký tự", () => {
    const s = "Lão phu  nghĩ ( rằng ) , vậy.";
    expect(stripCjk(s)).toBe(s);
  });

  it("kiểm tra cứng bắt được chữ dính", () => {
    expect(glueIssues("vây圍hãm", "vâyhãm")).toEqual(['Dính chữ sau khi lọc chữ Hán: "vâyhãm"']);
    expect(glueIssues("vây圍hãm", cleanModelText("vây圍hãm"))).toEqual([]);
    expect(ruleCheck(blank("nguyen-trai"), "Lão phu thấy giặc bị vâyhãm, hiền hữu ạ.", "Lão phu thấy giặc bị vây圍hãm, hiền hữu ạ.")).toContain(
      'Dính chữ sau khi lọc chữ Hán: "vâyhãm"',
    );
  });
});
