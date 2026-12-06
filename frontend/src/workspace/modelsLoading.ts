/**
 * Are 3D models loading right now? Set from the three.js chunk (three/loadingSignal.ts), read
 * by the Workspace without pulling three.js into the main chunk: after a dive from the lifted
 * camera, a screen's miniature stays over it until its models are in.
 */
let loading = false;

export const setModelsLoading = (value: boolean) => {
  loading = value;
};
export const modelsLoading = () => loading;
