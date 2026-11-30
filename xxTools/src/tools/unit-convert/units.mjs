// Each factor converts one unit to the panel's base unit.
// The optional offset is in source units, so base = (value + offset) * factor.
const foot = 0.3048;
const inch = 0.0254;
const mile = 1609.344;
const pound = 0.45359237;
const poundForce = pound * 9.80665;
const day = 86400;
const year = 365.2425 * day;
const usGallon = 231 * inch ** 3;
const imperialGallon = 0.00454609;
const statcoulomb = 1 / 2997924580;

/** @typedef {[label: string, factor: number, offset?: number]} Unit */
/** @typedef {{title: string, note?: string, units: Unit[]}} Panel */
/** @type {{title: string, panels: Panel[]}[]} */
export const categories = [
  {
    title: "长度重量",
    panels: [
      {
        title: "长度",
        units: [
          ["厘米 (cm)", 0.01],
          ["英寸 (in)", inch],
          ["米 (m)", 1],
          ["英尺 (ft)", foot],
          ["公里 (km)", 1000],
          ["毫米 (mm)", 0.001],
          ["微米 (μm)", 1e-6],
          ["英里 (mi)", mile],
          ["弗隆 (fur)", mile / 8],
          ["分米 (dm)", 0.1],
          ["码 (yd)", 3 * foot],
        ],
      },
      {
        title: "重量",
        units: [
          ["公斤 (kg)", 1],
          ["盎司 (oz)", pound / 16],
          ["克 (g)", 0.001],
          ["磅 (lb)", pound],
          ["吨 (t)", 1000],
          ["市斤", 0.5],
          ["英钱 (dwt)", 0.00155517384],
          ["长吨", 2240 * pound],
          ["短吨", 2000 * pound],
          ["英担 (cwt)", 112 * pound],
          ["美担 (cwt)", 100 * pound],
          ["打兰 (dr)", pound / 256],
          ["毫克 (mg)", 1e-6],
        ],
      },
    ],
  },
  {
    title: "面积体积",
    panels: [
      {
        title: "面积",
        units: [
          ["平方公里 (km²)", 1e6],
          ["公顷 (ha)", 1e4],
          ["平方米 (m²)", 1],
          ["平方分米 (dm²)", 0.01],
          ["平方厘米 (cm²)", 1e-4],
          ["平方毫米 (mm²)", 1e-6],
          ["平方英里 (mi²)", mile ** 2],
          ["英亩 (ac)", 43560 * foot ** 2],
          ["平方竿 (rd²)", (16.5 * foot) ** 2],
          ["平方码 (yd²)", (3 * foot) ** 2],
          ["平方英尺 (ft²)", foot ** 2],
          ["平方英寸 (in²)", inch ** 2],
        ],
      },
      {
        title: "体积",
        units: [
          ["立方米 (m³)", 1],
          ["公石 (hL)", 0.1],
          ["十升 (daL)", 0.01],
          ["升 (L / dm³)", 0.001],
          ["分升 (dL)", 1e-4],
          ["厘升 (cL)", 1e-5],
          ["毫升 (mL / cm³)", 1e-6],
          ["立方毫米 (mm³)", 1e-9],
          ["美制干量蒲式耳", 2150.42 * inch ** 3],
          ["美制干量配克", (2150.42 * inch ** 3) / 4],
          ["美制干量夸脱", (2150.42 * inch ** 3) / 32],
          ["美制干量品脱", (2150.42 * inch ** 3) / 64],
          ["英制蒲式耳", 8 * imperialGallon],
          ["英制加仑", imperialGallon],
          ["英制品脱", imperialGallon / 8],
          ["英制液量盎司", imperialGallon / 160],
          ["公制汤匙", 15e-6],
          ["公制茶匙", 5e-6],
          ["美制汤匙", usGallon / 256],
          ["美制茶匙", usGallon / 768],
          ["美制杯", usGallon / 16],
          ["美制液量加仑", usGallon],
          ["美制液量夸脱", usGallon / 4],
          ["美制液量品脱", usGallon / 8],
          ["美制及耳 (gi)", usGallon / 32],
          ["美制液量盎司", usGallon / 128],
          ["美制液量打兰", usGallon / 1024],
          ["美制量滴 (minim)", usGallon / 61440],
        ],
      },
    ],
  },
  {
    title: "压力功率",
    panels: [
      {
        title: "压力",
        units: [
          ["巴 (bar)", 1e5],
          ["千帕 (kPa)", 1000],
          ["百帕 (hPa)", 100],
          ["毫巴 (mbar)", 100],
          ["帕斯卡 (Pa)", 1],
          ["标准大气压 (atm)", 101325],
          ["托 (Torr)", 101325 / 760],
          ["毫米汞柱 (mmHg)", 133.322387415],
          ["磅力/平方英尺", poundForce / foot ** 2],
          ["磅力/平方英寸 (psi)", poundForce / inch ** 2],
          ["英寸汞柱 (inHg)", 133.322387415 * 25.4],
          ["公斤力/平方厘米", 98066.5],
          ["公斤力/平方米", 9.80665],
          ["毫米水柱 (mmH₂O)", 9.80665],
        ],
      },
      {
        title: "功率",
        units: [
          ["瓦 (W)", 1],
          ["千瓦 (kW)", 1000],
          ["英制马力 (hp)", 550 * foot * poundForce],
          ["米制马力 (PS)", 75 * 9.80665],
          ["公斤力·米/秒", 9.80665],
          ["千卡/秒 (kcal/s)", 4184],
          ["国际表英热单位/秒 (BTU/s)", 1055.05585262],
          ["英尺·磅力/秒", foot * poundForce],
          ["焦耳/秒 (J/s)", 1],
          ["牛顿·米/秒", 1],
        ],
      },
    ],
  },
  {
    title: "温度",
    panels: [
      {
        title: "温度",
        units: [
          ["摄氏度 (°C)", 1],
          ["华氏度 (°F)", 5 / 9, -32],
          ["开尔文 (K)", 1, -273.15],
          ["兰氏度 (°R)", 5 / 9, -491.67],
          ["列氏度 (°Ré)", 1.25],
        ],
      },
    ],
  },
  {
    title: "时间",
    panels: [
      {
        title: "时间",
        note: "月按公历平均年 ÷ 12 计算，年按 365.2425 天计算。",
        units: [
          ["秒 (s)", 1],
          ["分钟 (min)", 60],
          ["小时 (h)", 3600],
          ["天 (d)", day],
          ["周", 7 * day],
          ["平均月", year / 12],
          ["公历平均年", year],
          ["原子时间单位", 2.4188843265864e-17],
          ["飞秒 (fs)", 1e-15],
          ["皮秒 (ps)", 1e-12],
          ["纳秒 (ns)", 1e-9],
          ["微秒 (μs)", 1e-6],
          ["毫秒 (ms)", 1e-3],
          ["双周", 14 * day],
          ["儒略年", 365.25 * day],
          ["闰年", 366 * day],
          ["十年", 10 * year],
          ["世纪", 100 * year],
          ["千年", 1000 * year],
        ],
      },
    ],
  },
  {
    title: "角度",
    panels: [
      {
        title: "角度",
        units: [
          ["整圆 / 圈 (turn)", 360],
          ["度 (°)", 1],
          ["弧度 (rad)", 180 / Math.PI],
          ["百分度 (gon)", 0.9],
          ["密位 (NATO mil)", 360 / 6400],
          ["毫弧度 (mrad)", 0.18 / Math.PI],
          ["角分 (′)", 1 / 60],
          ["四分圆 / 直角", 90],
          ["角秒 (″)", 1 / 3600],
          ["六分圆", 60],
          ["十二分圆", 30],
        ],
      },
    ],
  },
  {
    title: "电容",
    panels: [
      {
        title: "电容",
        units: [
          ["法拉 (F)", 1],
          ["毫法 (mF)", 1e-3],
          ["微法 (μF)", 1e-6],
          ["纳法 (nF)", 1e-9],
          ["皮法 (pF)", 1e-12],
        ],
      },
      {
        title: "电荷",
        units: [
          ["库仑 (C / F·V / A·s)", 1],
          ["千库仑 (kC)", 1e3],
          ["兆库仑 (MC)", 1e6],
          ["毫库仑 (mC)", 1e-3],
          ["微库仑 (μC)", 1e-6],
          ["纳库仑 (nC)", 1e-9],
          ["皮库仑 (pC)", 1e-12],
          ["安培时 (Ah)", 3600],
          ["安培分 (A·min)", 60],
          ["绝对库仑 (abC / emu)", 10],
          ["静库仑 (statC / esu / Fr)", statcoulomb],
          ["法拉第电荷（每摩尔元电荷）", 96485.33212331002],
        ],
      },
    ],
  },
  {
    title: "速度",
    panels: [
      {
        title: "速度",
        note: "空气声速和马赫数按 15 °C 标准大气近似，水中声速及宇宙速度也采用近似值。",
        units: [
          ["米/秒 (m/s)", 1],
          ["千米/时 (km/h)", 1 / 3.6],
          ["英里/时 (mph)", mile / 3600],
          ["节 (kn)", 1852 / 3600],
          ["厘米/时", 0.01 / 3600],
          ["厘米/秒", 0.01],
          ["英尺/时", foot / 3600],
          ["英尺/分", foot / 60],
          ["英尺/秒", foot],
          ["英寸/时", inch / 3600],
          ["英寸/分", inch / 60],
          ["英寸/秒", inch],
          ["千米/分", 1000 / 60],
          ["千米/秒", 1000],
          ["真空光速 (c)", 299792458],
          ["马赫 (Ma)", 340.294],
          ["米/时", 1 / 3600],
          ["米/分", 1 / 60],
          ["英里/分", mile / 60],
          ["英里/秒", mile],
          ["毫米/时", 0.001 / 3600],
          ["毫米/分", 0.001 / 60],
          ["毫米/秒", 0.001],
          ["第一宇宙速度", 7900],
          ["第二宇宙速度", 11200],
          ["第三宇宙速度", 16700],
          ["空气声速", 340.294],
          ["水中声速", 1482],
          ["码/时", (3 * foot) / 3600],
          ["码/分", (3 * foot) / 60],
          ["码/秒", 3 * foot],
        ],
      },
    ],
  },
];

/** @param {string} raw @param {Unit} from @param {Unit} to */
export function convert(raw, from, to) {
  const input = raw.trim();
  if (!input) return "";
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(input)) return "";
  const value = Number(input);
  const result = (value + (from[2] ?? 0)) * (from[1] / to[1]) - (to[2] ?? 0);
  return Number.isFinite(result) ? String(Number(result.toPrecision(12))) : "";
}
