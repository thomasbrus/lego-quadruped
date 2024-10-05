import { GUI } from "dat.gui";

const initialState = {
  hipAngles: [0, 0],
  upperLegAngles: [0, 0, 0, 0],
  lowerLegAngles: [0, 0, 0, 0],
};

export class Controller extends GUI {
  state: {
    hipAngles: number[];
    upperLegAngles: number[];
    lowerLegAngles: number[];
  };

  constructor() {
    super();

    this.state = initialState;

    const frontLeftFolder = this.addFolder("Front left");
    frontLeftFolder.add(this.state.hipAngles, 0, -30, 30);
    frontLeftFolder.add(this.state.upperLegAngles, 0, -90, 90);
    frontLeftFolder.add(this.state.lowerLegAngles, 0, -90, 0);
    frontLeftFolder.open();

    const frontRightFolder = this.addFolder("Front right");
    frontRightFolder.add(this.state.hipAngles, 0, -30, 30);
    frontRightFolder.add(this.state.upperLegAngles, 1, -90, 90);
    frontRightFolder.add(this.state.lowerLegAngles, 1, -90, 0);
    frontRightFolder.open();

    const backLeftFolder = this.addFolder("Back left");
    backLeftFolder.add(this.state.hipAngles, 1, -30, 30);
    backLeftFolder.add(this.state.upperLegAngles, 2, -90, 90);
    backLeftFolder.add(this.state.lowerLegAngles, 2, -90, 0);
    backLeftFolder.open();

    const backRightFolder = this.addFolder("Back right");
    backRightFolder.add(this.state.hipAngles, 1, -30, 30);
    backRightFolder.add(this.state.upperLegAngles, 3, -90, 90);
    backRightFolder.add(this.state.lowerLegAngles, 3, -90, 0);
    backRightFolder.open();

    const actions = {
      Reset: () => {
        for (const f in this.__folders) {
          this.__folders[f].__controllers.forEach((c) => c.setValue(0));
        }
      },
    };

    this.add(actions, "Reset");
  }
}
