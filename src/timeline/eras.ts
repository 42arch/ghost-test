export type BorderMaterialKind =
  | 'sandstone'
  | 'clay'
  | 'papyrus-reed'
  | 'lead-came'
  | 'wood-hoop'
  | 'gilt-vellum'
  | 'zoetrope-brass'
  | 'blueprint-rule'
  | 'bauhaus-bar'
  | 'film-sprocket'
  | 'comic-gutter'
  | 'phosphor-bezel'
  | 'neon-tube'
  | 'pixel-brick'
  | 'wireframe-rail'
  | 'studio-slate'
  | 'y2k-bevel'
  | 'paper-deckle'
  | 'tiktok-bezel'
  | 'particle-beam'
  | 'devtools-ruler';

export type GhostStyleId =
  | 'sketch'
  | 'tassili'
  | 'clay'
  | 'egyptPapyrus'
  | 'stainedGlass'
  | 'embroidery'
  | 'renaissanceParchment'
  | 'zoetrope'
  | 'cyanotype'
  | 'bauhaus'
  | 'rubberhose'
  | 'halftone'
  | 'oscilloscope'
  | 'neon'
  | 'pixel8bit'
  | 'lowpoly'
  | 'claymation'
  | 'y2k'
  | 'papercut'
  | 'tiktok'
  | 'particles'
  | 'devtools';

export type SpecialTransitionKind = 'none' | 'neon-to-wireframe' | 'particles-to-css';

export interface EraPalette {
  /** Dominant canvas / backdrop tone */
  bg: string;
  /** Secondary depth surface */
  bgDeep: string;
  /** Primary material / architectural tone */
  primary: string;
  /** Secondary supporting tone */
  secondary: string;
  /** High-intent accent */
  accent: string;
  /** Ink / high-contrast linework or text */
  ink: string;
  /** Subtle stamp paper surface */
  stampBg: string;
  /** Stamp ink color */
  stampInk: string;
  /** Border trim color (hex) */
  borderColor: string;
  /** Crossing sparkle / ripple tint */
  rippleColor: string;
  /** Timeline swatch color */
  swatch: string;
}

export interface EraMetadata {
  index: number; // 1..21
  id: string;
  slug: string;
  zhName: string;
  enName: string;
  yearLabel: string;
  mediumLabel: string;
  interactionNote: string;
  ghostStyle: GhostStyleId;
  borderMaterial: BorderMaterialKind;
  fpsCap: number | null;
  specialExitTransition: SpecialTransitionKind;
  stampShape: 'perforated' | 'postmark';
  palette: EraPalette;
}

export interface SegmentMetadata {
  segmentIndex: number; // 0..22
  kind: 'intro' | 'era' | 'outro';
  id: string;
  zhName: string;
  enName: string;
  yearLabel: string;
  startTime: number;
  endTime: number;
  duration: number;
  swatch: string;
  era?: EraMetadata;
}

export const ERAS: readonly EraMetadata[] = [
  {
    index: 1,
    id: '01-tassili',
    slug: 'tassili',
    zhName: '撒哈拉岩画',
    enName: 'Tassili Saharan Rock Art',
    yearLabel: '约前4000',
    mediumLabel: '塔西里矿物颜料',
    interactionNote: '蘸取红赭石颜料在砂岩壁画上添了一只活蹦乱跳的岩画小幽灵',
    ghostStyle: 'tassili',
    borderMaterial: 'sandstone',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#C89262',
      bgDeep: '#834D30',
      primary: '#A84228',
      secondary: '#DFB77E',
      accent: '#E8CFA2',
      ink: '#2E1E15',
      stampBg: '#EFE0C7',
      stampInk: '#542719',
      borderColor: '#73432B',
      rippleColor: '#F1CFA0',
      swatch: '#AD5336',
    },
  },
  {
    index: 2,
    id: '02-clay',
    slug: 'clay',
    zhName: '美索不达米亚湿泥板',
    enName: 'Mesopotamian Clay Tablet',
    yearLabel: '约前2500',
    mediumLabel: '楔形文字浮雕',
    interactionNote: '在未干陶土上按下两只圆滚滚的小手印',
    ghostStyle: 'clay',
    borderMaterial: 'clay',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#C79B6E',
      bgDeep: '#8E623D',
      primary: '#B58354',
      secondary: '#D9B791',
      accent: '#6B3D22',
      ink: '#3A2112',
      stampBg: '#EFE0C9',
      stampInk: '#5B341C',
      borderColor: '#7D5132',
      rippleColor: '#E8C59B',
      swatch: '#B98455',
    },
  },
  {
    index: 3,
    id: '03-egypt-papyrus',
    slug: 'egyptPapyrus',
    zhName: '古埃及莎草纸卷轴',
    enName: 'Ancient Egyptian Papyrus Scroll',
    yearLabel: '约前1300',
    mediumLabel: '莎草纸网格 · 借戴头巾',
    interactionNote: '悄悄借走法老的蓝金条纹头巾摆拍留念，离开前又乖乖还回法老头顶',
    ghostStyle: 'egyptPapyrus',
    borderMaterial: 'papyrus-reed',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#E3C88C',
      bgDeep: '#B38849',
      primary: '#1E4C7A',
      secondary: '#B9462B',
      accent: '#D9A438',
      ink: '#2D1E10',
      stampBg: '#F4E6C3',
      stampInk: '#3A2613',
      borderColor: '#9E7238',
      rippleColor: '#F7D97E',
      swatch: '#C99A49',
    },
  },
  {
    index: 4,
    id: '03-stained-glass',
    slug: 'stained-glass',
    zhName: '哥特教堂彩绘玻璃',
    enName: 'Gothic Stained Glass',
    yearLabel: '约1250',
    mediumLabel: '铅条镶嵌玻璃',
    interactionNote: '顺手把折射彩虹拨到肃穆骑士脸上',
    ghostStyle: 'stainedGlass',
    borderMaterial: 'lead-came',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#16274A',
      bgDeep: '#0B1326',
      primary: '#1E4A8A',
      secondary: '#8F1D32',
      accent: '#E3A93B',
      ink: '#F6E8CC',
      stampBg: '#111E39',
      stampInk: '#F0D59C',
      borderColor: '#1E1D22',
      rippleColor: '#6FD8FF',
      swatch: '#275393',
    },
  },
  {
    index: 5,
    id: '04-embroidery',
    slug: 'embroidery',
    zhName: '中式织锦苏绣',
    enName: 'Suzhou Silk Embroidery',
    yearLabel: '约1400',
    mediumLabel: '丝线织物',
    interactionNote: '调皮扯松仙鹤翅膀金线又赶紧拍平',
    ghostStyle: 'embroidery',
    borderMaterial: 'wood-hoop',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#2B4C48',
      bgDeep: '#1B3431',
      primary: '#3B6660',
      secondary: '#C9A45C',
      accent: '#B9493E',
      ink: '#F4ECDD',
      stampBg: '#F4ECDD',
      stampInk: '#8C332B',
      borderColor: '#8B5D38',
      rippleColor: '#E5C67E',
      swatch: '#3B6A62',
    },
  },
  {
    index: 6,
    id: '07-renaissance-parchment',
    slug: 'renaissanceParchment',
    zhName: '文艺复兴羊皮纸手稿',
    enName: 'Renaissance Parchment Codex',
    yearLabel: '约1500',
    mediumLabel: '鹅毛笔与黄金比例手稿',
    interactionNote: '钻进维特鲁威几何圆框摆拍，再轻拨达·芬奇扑翼机草图让它展翼飞走',
    ghostStyle: 'renaissanceParchment',
    borderMaterial: 'gilt-vellum',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#E8D9BC',
      bgDeep: '#BD9F73',
      primary: '#4E3422',
      secondary: '#9E3C2B',
      accent: '#CE9A3B',
      ink: '#2E1E13',
      stampBg: '#F6ECD8',
      stampInk: '#4B3220',
      borderColor: '#8E6A3A',
      rippleColor: '#ECC472',
      swatch: '#9B6F40',
    },
  },
  {
    index: 7,
    id: '05-zoetrope',
    slug: 'zoetrope',
    zhName: '维多利亚手摇走马灯',
    enName: 'Victorian Zoetrope',
    yearLabel: '约1870',
    mediumLabel: '光学机械玩具 · 12fps',
    interactionNote: '混入小马剪影队伍并轻推旋转筒壁加速',
    ghostStyle: 'zoetrope',
    borderMaterial: 'zoetrope-brass',
    fpsCap: 12,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#DFC79C',
      bgDeep: '#B59663',
      primary: '#9A7440',
      secondary: '#36271A',
      accent: '#9C422B',
      ink: '#261A10',
      stampBg: '#EFE0C3',
      stampInk: '#3A2819',
      borderColor: '#7C5D32',
      rippleColor: '#F0CFA0',
      swatch: '#B98F54',
    },
  },
  {
    index: 8,
    id: '06-cyanotype',
    slug: 'cyanotype',
    zhName: '建筑蓝晒图纸',
    enName: 'Architectural Blueprint',
    yearLabel: '约1900',
    mediumLabel: '普鲁士蓝工程图',
    interactionNote: '借来圆规与直尺绕圆心画出一整圈标准弧线',
    ghostStyle: 'cyanotype',
    borderMaterial: 'blueprint-rule',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#1B4978',
      bgDeep: '#123458',
      primary: '#245B91',
      secondary: '#DCECF9',
      accent: '#88C8F2',
      ink: '#F2F8FD',
      stampBg: '#163D66',
      stampInk: '#E3F0FB',
      borderColor: '#C9DFEE',
      rippleColor: '#A9DCFF',
      swatch: '#245D94',
    },
  },
  {
    index: 9,
    id: '07-bauhaus',
    slug: 'bauhaus',
    zhName: '包豪斯几何海报',
    enName: 'Bauhaus Constructivist Poster',
    yearLabel: '约1925',
    mediumLabel: '现代平面构成',
    interactionNote: '撞飞黄圆球后凌空接住，重新归位包豪斯几何平衡',
    ghostStyle: 'bauhaus',
    borderMaterial: 'bauhaus-bar',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#ECE3D0',
      bgDeep: '#DFD2B8',
      primary: '#C7382B',
      secondary: '#224C85',
      accent: '#DFA72A',
      ink: '#1C1B19',
      stampBg: '#F5EFE2',
      stampInk: '#1D1C19',
      borderColor: '#1E1D1A',
      rippleColor: '#E5AE32',
      swatch: '#C84031',
    },
  },
  {
    index: 10,
    id: '08-rubberhose',
    slug: 'rubberhose',
    zhName: '黑白橡皮管动画',
    enName: 'Rubber-Hose Cel Animation',
    yearLabel: '1930s',
    mediumLabel: '赛璐珞电影 · 12fps',
    interactionNote: '礼貌地替好奇弯腰的老路灯压了压灯罩',
    ghostStyle: 'rubberhose',
    borderMaterial: 'film-sprocket',
    fpsCap: 12,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#D9D1BF',
      bgDeep: '#B9AF9B',
      primary: '#26231F',
      secondary: '#EAE3D3',
      accent: '#7A7162',
      ink: '#1B1814',
      stampBg: '#EAE3D4',
      stampInk: '#221E1A',
      borderColor: '#22201D',
      rippleColor: '#F3EEE2',
      swatch: '#8B8273',
    },
  },
  {
    index: 11,
    id: '09-halftone',
    slug: 'halftone',
    zhName: '半色调彩色连环画',
    enName: 'CMYK Halftone Comic',
    yearLabel: '1960s',
    mediumLabel: '网点印刷分镜',
    interactionNote: '跨分镜偷走惊愕侦探的红色感叹号再塞回',
    ghostStyle: 'halftone',
    borderMaterial: 'comic-gutter',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#F3E8CE',
      bgDeep: '#E2D0A8',
      primary: '#2B7DA8',
      secondary: '#D4483B',
      accent: '#E2B432',
      ink: '#1A1918',
      stampBg: '#FAF3E3',
      stampInk: '#1A1918',
      borderColor: '#FAF7F0',
      rippleColor: '#E05647',
      swatch: '#D45746',
    },
  },
  {
    index: 12,
    id: '10-oscilloscope',
    slug: 'oscilloscope',
    zhName: '矢量示波器实验室',
    enName: 'Analog Vector Oscilloscope',
    yearLabel: '1970s',
    mediumLabel: 'P31 荧光矢量波形',
    interactionNote: '顺着荧光正弦波穿过利萨如旋涡，与矢量谐波共振起舞',
    ghostStyle: 'oscilloscope',
    borderMaterial: 'phosphor-bezel',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#06120B',
      bgDeep: '#030905',
      primary: '#2AD87E',
      secondary: '#7CFFB8',
      accent: '#C6FFE0',
      ink: '#DDFEEB',
      stampBg: '#091810',
      stampInk: '#78F5B1',
      borderColor: '#2B3538',
      rippleColor: '#5AF5A3',
      swatch: '#26A864',
    },
  },
  {
    index: 13,
    id: '11-neon',
    slug: 'neon',
    zhName: '深夜街头霓虹灯牌',
    enName: 'Midnight Neon Signboard',
    yearLabel: '1980s',
    mediumLabel: '玻璃灯管辉光',
    interactionNote: '轻敲两下接触不良的咖啡灯牌让它稳定亮起',
    ghostStyle: 'neon',
    borderMaterial: 'neon-tube',
    fpsCap: null,
    specialExitTransition: 'neon-to-wireframe',
    stampShape: 'perforated',
    palette: {
      bg: '#111524',
      bgDeep: '#090B14',
      primary: '#4FE3EA',
      secondary: '#EB5D78',
      accent: '#F5B552',
      ink: '#E7F9FB',
      stampBg: '#121829',
      stampInk: '#7BF0F5',
      borderColor: '#36B8C4',
      rippleColor: '#69F6FF',
      swatch: '#3BB8C8',
    },
  },
  {
    index: 14,
    id: '12-pixel-game',
    slug: 'pixel8bit',
    zhName: '8-Bit 像素卡带',
    enName: '8-Bit Pixel Cartridge',
    yearLabel: '1980s',
    mediumLabel: '红白机点阵精灵',
    interactionNote: '纵身顶撞问号砖块弹出一枚闪烁像素金币',
    ghostStyle: 'pixel8bit',
    borderMaterial: 'pixel-brick',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#5C94FC',
      bgDeep: '#3260C8',
      primary: '#C84C0C',
      secondary: '#00A800',
      accent: '#FCC438',
      ink: '#FFFDF5',
      stampBg: '#18182C',
      stampInk: '#FCE084',
      borderColor: '#C84C0C',
      rippleColor: '#FFE066',
      swatch: '#4D88F0',
    },
  },
  {
    index: 15,
    id: '13-lowpoly',
    slug: 'lowpoly',
    zhName: '早期 3D 渲染实验室',
    enName: 'Early 3D Rendering Lab',
    yearLabel: '1990s',
    mediumLabel: '低多边形与高洛德着色',
    interactionNote: '掀起犹他茶壶壶盖冒出一团线框三角蒸汽',
    ghostStyle: 'lowpoly',
    borderMaterial: 'wireframe-rail',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#1D2940',
      bgDeep: '#101828',
      primary: '#4D7DB8',
      secondary: '#8CA7C9',
      accent: '#63D6B4',
      ink: '#E6EFFA',
      stampBg: '#18243A',
      stampInk: '#8AE3C8',
      borderColor: '#569CD6',
      rippleColor: '#7BE8C7',
      swatch: '#4B78B4',
    },
  },
  {
    index: 16,
    id: '13b-claymation',
    slug: 'claymation',
    zhName: '黏土定格动画剧场',
    enName: 'Claymation Stop-Motion Theater',
    yearLabel: '1990s',
    mediumLabel: '定格黏土剧场 · 12fps',
    interactionNote: '啪嗒打板戴上赤陶贝雷帽，在 12 帧手捏指印里压扁弹起逗乐羊毛泥偶',
    ghostStyle: 'claymation',
    borderMaterial: 'studio-slate',
    fpsCap: 12,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#4E3932',
      bgDeep: '#2A1D19',
      primary: '#C84B36',
      secondary: '#6B9868',
      accent: '#E9BA4A',
      ink: '#F7EFE0',
      stampBg: '#F4E8D2',
      stampInk: '#4A261B',
      borderColor: '#252326',
      rippleColor: '#F8D47C',
      swatch: '#C5563E',
    },
  },
  {
    index: 17,
    id: '14-y2k-os',
    slug: 'y2k-os',
    zhName: '千禧年桌面操作系统',
    enName: 'Millennium Desktop OS',
    yearLabel: '2000s',
    mediumLabel: '经典立体图形界面',
    interactionNote: '撞出经典弹窗残影拖尾并自己点掉「确定」',
    ghostStyle: 'y2k',
    borderMaterial: 'y2k-bevel',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#2A7878',
      bgDeep: '#1C5757',
      primary: '#C9C9C9',
      secondary: '#1D3E8A',
      accent: '#E8E8E8',
      ink: '#171717',
      stampBg: '#D4D0C8',
      stampInk: '#1A2454',
      borderColor: '#C0C0C0',
      rippleColor: '#92E3E3',
      swatch: '#2F8282',
    },
  },
  {
    index: 18,
    id: '15-papercut',
    slug: 'papercut',
    zhName: '多层立体剪纸微缩盒',
    enName: 'Layered Papercut Diorama',
    yearLabel: '2010s',
    mediumLabel: '手工艺光影剧场',
    interactionNote: '钻进纸山夹缝掀云偷看，拉亮微缩盒星灯惊起折纸群鹤',
    ghostStyle: 'papercut',
    borderMaterial: 'paper-deckle',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'postmark',
    palette: {
      bg: '#E8DDD2',
      bgDeep: '#CBB9A8',
      primary: '#98A89A',
      secondary: '#C99787',
      accent: '#D9A760',
      ink: '#40352D',
      stampBg: '#F4EDE4',
      stampInk: '#544338',
      borderColor: '#D6C4B0',
      rippleColor: '#F2E5D5',
      swatch: '#BA9B89',
    },
  },
  {
    index: 19,
    id: '16-particles',
    slug: 'particles',
    zhName: '生成艺术粒子流场',
    enName: 'Generative Curl-Noise Field',
    yearLabel: '2020s',
    mediumLabel: 'GPU 流体着色器',
    interactionNote: '入场轻扰星雾，悬停唤起丝绸流光并随行变换疏密',
    ghostStyle: 'particles',
    borderMaterial: 'particle-beam',
    fpsCap: null,
    specialExitTransition: 'particles-to-css',
    stampShape: 'postmark',
    palette: {
      bg: '#0C1120',
      bgDeep: '#060912',
      primary: '#58A6E8',
      secondary: '#C282D9',
      accent: '#F0B66B',
      ink: '#EAF3FC',
      stampBg: '#10182B',
      stampInk: '#A3D2FA',
      borderColor: '#6BB8F5',
      rippleColor: '#9CD8FF',
      swatch: '#5B8FD9',
    },
  },
  {
    index: 20,
    id: '17-devtools',
    slug: 'devtools',
    zhName: '实时浏览器审查元素',
    enName: 'Live Browser Inspector',
    yearLabel: '当下',
    mediumLabel: '打破第四面墙',
    interactionNote: '抓住右下角缩放控点拉高自己后眨眼致意',
    ghostStyle: 'devtools',
    borderMaterial: 'devtools-ruler',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#1A1E26',
      bgDeep: '#12151B',
      primary: '#56C8E8',
      secondary: '#E5A863',
      accent: '#8BD48A',
      ink: '#DCE4F0',
      stampBg: '#1E2430',
      stampInk: '#72D5F0',
      borderColor: '#48B9DB',
      rippleColor: '#7BE3FF',
      swatch: '#46A4C4',
    },
  },
  {
    index: 21,
    id: '16a-tiktok',
    slug: 'tiktok',
    zhName: '竖屏短视频流',
    enName: 'Vertical Short-Video Feed',
    yearLabel: '2020s',
    mediumLabel: '竖屏手账碎片 · 向上滑',
    interactionNote: '双击屏幕点亮满屏红心，指尖向上一划在动态模糊中切入下一条手账碎片',
    ghostStyle: 'tiktok',
    borderMaterial: 'tiktok-bezel',
    fpsCap: null,
    specialExitTransition: 'none',
    stampShape: 'perforated',
    palette: {
      bg: '#141724',
      bgDeep: '#090A10',
      primary: '#FE2C55',
      secondary: '#25F4EE',
      accent: '#FF4B6E',
      ink: '#F6F7FB',
      stampBg: '#20263A',
      stampInk: '#EEF4FA',
      borderColor: '#222634',
      rippleColor: '#25F4EE',
      swatch: '#D83B5E',
    },
  },
];

export const INTRO_DURATION = 5.0; // 2.5 bars (10 beats)
export const ERA_DURATION = 6.0; // 3 bars (12 beats)
export const OUTRO_DURATION = 10.0; // 5 bars (20 beats)
export const TOTAL_DURATION = INTRO_DURATION + ERAS.length * ERA_DURATION + OUTRO_DURATION; // 141.0s

export const SEGMENTS: readonly SegmentMetadata[] = [
  {
    segmentIndex: 0,
    kind: 'intro',
    id: 'intro',
    zhName: '手账扉页',
    enName: 'Journal Title Page',
    yearLabel: '第 1 页',
    startTime: 0,
    endTime: INTRO_DURATION,
    duration: INTRO_DURATION,
    swatch: '#D8C8AE',
  },
  ...ERAS.map((era, idx): SegmentMetadata => {
    const startTime = INTRO_DURATION + idx * ERA_DURATION;
    return {
      segmentIndex: idx + 1,
      kind: 'era',
      id: era.id,
      zhName: era.zhName,
      enName: era.enName,
      yearLabel: era.yearLabel,
      startTime,
      endTime: startTime + ERA_DURATION,
      duration: ERA_DURATION,
      swatch: era.palette.swatch,
      era,
    };
  }),
  {
    segmentIndex: ERAS.length + 1,
    kind: 'outro',
    id: 'outro',
    zhName: '跨时代明信片画册',
    enName: 'Cross-Era Postcard Album',
    yearLabel: '纪念页',
    startTime: INTRO_DURATION + ERAS.length * ERA_DURATION,
    endTime: TOTAL_DURATION,
    duration: OUTRO_DURATION,
    swatch: '#C9B391',
  },
];
