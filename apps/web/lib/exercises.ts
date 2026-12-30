import type { Tone } from "@tone-trainer/scoring";

export type Exercise = {
  id: string;
  syllables: { pinyin: string; tone: Tone; spokenTone: Tone }[];
  referenceIds: string[];
  /** Null when no common character has this reading. */
  character: string | null;
  /** In Spanish. */
  meaning: string | null;
  /** Not a word on its own, so only good for practising the tone. */
  drill: boolean;
  /**
   * What the browser's voice reads aloud. Null when the character has several
   * readings and the voice could say another one.
   */
  spokenText: string | null;
};

export const TONES: { tone: Tone; name: string }[] = [
  { tone: 1, name: "high and level" },
  { tone: 2, name: "rising" },
  { tone: 3, name: "low" },
  { tone: 4, name: "falling" },
];

type Entry = [
  pinyin: string,
  character: string | null,
  meaning: string | null,
  kind?: "drill" | "silent drill",
];

const SYLLABLES: { base: string; hint: string; tones: [Entry, Entry, Entry, Entry] }[] = [
  {
    base: "ma",
    hint: "Like “ma” in “mamá”.",
    tones: [["mā", "妈", "mamá"], ["má", "麻", "cáñamo; entumecido"], ["mǎ", "马", "caballo"], ["mà", "骂", "insultar, regañar"]],
  },
  {
    base: "ba",
    hint: "Pinyin b is the Spanish p of “pan”, with no puff of air. With a puff it would be pinyin p.",
    tones: [["bā", "八", "ocho"], ["bá", "拔", "arrancar, sacar"], ["bǎ", "把", "agarrar"], ["bà", "爸", "papá"]],
  },
  {
    base: "da",
    hint: "Pinyin d is close to the Spanish t of “taza”, with no puff of air. With a puff it would be pinyin t.",
    tones: [["dā", "搭", "montar, armar"], ["dá", "达", "alcanzar, llegar a"], ["dǎ", "打", "golpear"], ["dà", "大", "grande"]],
  },
  {
    base: "fa",
    hint: "Like “fa” in “fama”.",
    tones: [["fā", "发", "enviar, emitir"], ["fá", "罚", "castigar, multar"], ["fǎ", "法", "ley; método"], ["fà", "珐", "esmalte (en 珐琅 fàláng)", "drill"]],
  },
  {
    base: "mi",
    hint: "Like “mi” in “misa”.",
    tones: [["mī", "咪", "sonido para llamar al gato", "drill"], ["mí", "迷", "perderse; fanático"], ["mǐ", "米", "arroz crudo; metro"], ["mì", "蜜", "miel"]],
  },
  {
    base: "ni",
    hint: "Like “ni” in “nido”.",
    tones: [["nī", "妮", "niña (en nombres)", "drill"], ["ní", "泥", "barro"], ["nǐ", "你", "tú"], ["nì", "逆", "contrario, inverso"]],
  },
  {
    base: "li",
    hint: "Like “li” in “lima”.",
    tones: [["lī", "哩", "sílaba sonora, sin significado propio", "silent drill"], ["lí", "梨", "pera"], ["lǐ", "里", "dentro"], ["lì", "力", "fuerza"]],
  },
  {
    base: "mu",
    hint: "Like “mu” in “mula”, with the lips rounded.",
    tones: [["mū", null, null, "silent drill"], ["mú", "模", "molde; aspecto (en 模样 múyàng)", "silent drill"], ["mǔ", "母", "madre; hembra"], ["mù", "木", "madera"]],
  },
  {
    base: "lu",
    hint: "Like “lu” in “luna”, with the lips rounded.",
    tones: [["lū", "噜", "sílaba sonora, sin significado propio", "drill"], ["lú", "炉", "horno, estufa"], ["lǔ", "鲁", "tosco; apellido Lu"], ["lù", "路", "camino, calle"]],
  },
  {
    base: "wu",
    hint: "Just the “u” of “uva”. Do not add a “g” sound, as in “gu”.",
    tones: [["wū", "屋", "casa, habitación"], ["wú", "无", "no haber, sin"], ["wǔ", "五", "cinco"], ["wù", "物", "cosa, objeto"]],
  },
];

export const BASES = SYLLABLES.map(({ base }) => base);

export const hintFor = (base: string) => SYLLABLES.find((s) => s.base === base)?.hint ?? "";

export const exerciseId = (base: string, tone: Tone) => `${base}${tone}`;

export const EXERCISES: Exercise[] = SYLLABLES.flatMap(({ base, tones }) =>
  tones.map(([pinyin, character, meaning, kind], i) => {
    const tone = (i + 1) as Tone;
    return {
      id: exerciseId(base, tone),
      syllables: [{ pinyin, tone, spokenTone: tone }],
      referenceIds: [`model-tone-${tone}`],
      character,
      meaning,
      drill: kind !== undefined,
      spokenText: kind === "silent drill" ? null : character,
    };
  }),
);
