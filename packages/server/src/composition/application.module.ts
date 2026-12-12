import { ExportAnimationUseCase, FindAnimationUseCase, SaveUploadUseCase } from "server/application";
import type { Config } from "../config";
import type { InfrastructureModule } from "./infrastructure.module";

// The application module: the use cases over the infrastructure the app got. Wiring only, no decisions — config
// values that belong to a scenario arrive here as arguments.
export interface ApplicationModule {
  saveUpload: SaveUploadUseCase;
  exportAnimation: ExportAnimationUseCase;
  findAnimation: FindAnimationUseCase;
}

export function buildApplication(infra: InfrastructureModule, config: Config): ApplicationModule {
  return {
    saveUpload: new SaveUploadUseCase({ uploads: infra.uploads, imageInfo: infra.imageInfo }),
    exportAnimation: new ExportAnimationUseCase({
      animations: infra.animations,
      assembly: infra.animationAssembly,
      renderFrameTo: (graph, pngPath) => infra.renderFrame({ graph, outPath: pngPath }).then(() => {}),
      maxFrames: config.renderMaxFrames,
    }),
    findAnimation: new FindAnimationUseCase(infra.animations),
  };
}
