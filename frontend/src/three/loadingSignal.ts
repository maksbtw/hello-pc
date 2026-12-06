import { useProgress } from '@react-three/drei';
import { setModelsLoading } from '../workspace/modelsLoading';

// Mirrors three's loading state (drei's progress store) for the Workspace (modelsLoading.ts).
setModelsLoading(useProgress.getState().active);
useProgress.subscribe((s) => setModelsLoading(s.active));
