declare module "@3d-dice/dice-box" {
  export interface DiceBoxConfig {
    container: string;
    id?: string;
    assetPath?: string;
    origin?: string;
    theme?: string;
    themeColor?: string;
    enableShadows?: boolean;
    shadowTransparency?: number;
    lightIntensity?: number;
    delay?: number;
    scale?: number;
    gravity?: number;
    mass?: number;
    friction?: number;
    restitution?: number;
    angularDamping?: number;
    linearDamping?: number;
    spinForce?: number;
    throwForce?: number;
    startingHeight?: number;
    settleTimeout?: number;
    offscreen?: boolean;
    suspendSimulation?: boolean;
    onBeforeRoll?: (notation: unknown) => void;
    onDieComplete?: (dieResult: DiceBoxDieResult) => void;
    onRollComplete?: (results: unknown) => void;
  }

  export interface DiceBoxDieResult {
    sides: number | string;
    dieType?: string;
    groupId?: number;
    rollId?: number;
    theme?: string;
    themeColor?: string;
    value: number;
  }

  export interface DiceBoxRollOptions {
    theme?: string;
    themeColor?: string;
    newStartPoint?: boolean;
  }

  export default class DiceBox {
    constructor(config: DiceBoxConfig);
    init(): Promise<this>;
    roll(
      notation: string | string[],
      options?: DiceBoxRollOptions
    ): Promise<DiceBoxDieResult[]>;
    clear(): this;
    show(): this;
    hide(hideClass?: string): this;
    updateConfig(config: Partial<DiceBoxConfig>): Promise<this>;
  }
}
