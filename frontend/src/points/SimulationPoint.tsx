import { Navigate, Route, Routes } from 'react-router-dom';
import SimulationEntry from '../simulation/SimulationEntry';
import SimulationStep from '../simulation/SimulationStep';
import SimulationDone from '../simulation/SimulationDone';

/**
 * The main journey [0, -3], right under the PC. One point owns all /main-journey/* URLs: moving between steps
 * changes what's inside this window, not the camera position. Loaded lazily (see points.tsx); its skeleton lives
 * in Skeletons.tsx.
 */
export default function SimulationPoint() {
  return (
    <Routes>
      <Route path="/main-journey" element={<SimulationEntry />} />
      <Route path="/main-journey/step/:n" element={<SimulationStep />} />
      <Route path="/main-journey/done" element={<SimulationDone />} />
      <Route path="*" element={<Navigate to="/main-journey" replace />} />
    </Routes>
  );
}
