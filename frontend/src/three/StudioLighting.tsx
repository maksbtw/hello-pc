import { Environment, Lightformer } from '@react-three/drei';
import { THEME } from '../theme';

/**
 * Offline lighting shared by every 3D view. Instead of directional lights alone: IBL from
 * Lightformers (rendered once into a cubemap, no HDRI from the network) gives metal
 * something to reflect and a natural fill. The direct key adds crisp light and shade.
 */
interface StudioLightingProps {
  /** Where the key light comes from (it points at the origin). */
  keyPosition?: [number, number, number];
  /** The key casts shadows (the Canvas needs `shadows`; meshes opt in with castShadow). */
  shadows?: boolean;
  /** Half the side of the square the shadow camera covers around the origin. */
  shadowExtent?: number;
}

export default function StudioLighting({
  keyPosition = [0.4, 6, 1.6],
  shadows = false,
  shadowExtent = 0.5,
}: StudioLightingProps) {
  return (
    <>
      <ambientLight intensity={0.3} />
      {/* Key: warm, from above, angled slightly toward the camera. With shadows its shadow
          camera covers a square of 2 × shadowExtent around the origin. */}
      <directionalLight
        position={keyPosition}
        intensity={1.8}
        color={THEME.lampSoft}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-camera-near={1}
        shadow-camera-far={8}
        shadow-bias={-0.0004}
        shadow-normalBias={0.002}
      />

      <Environment resolution={256} frames={1}>
        {/* Lamp shade: a big, warm, bright plane above the model. */}
        <Lightformer
          form="rect"
          intensity={3}
          color={THEME.lampSoft}
          position={[0, 5, 0.5]}
          scale={[8, 3, 1]}
        />
        {/* Left fill: warm (orange/81). */}
        <Lightformer
          form="rect"
          intensity={1.2}
          color={THEME.lamp}
          position={[-5, 1.5, 1]}
          scale={[5, 5, 1]}
        />
        {/* Right/front fill: nearly white, lively reflections on metal. */}
        <Lightformer
          form="rect"
          intensity={1.4}
          color={THEME.lampFill}
          position={[4, 1, 4]}
          scale={[5, 5, 1]}
        />
        {/* Rim at the back: a cool outline that lifts it off the background. */}
        <Lightformer
          form="rect"
          intensity={1}
          color={THEME.sky}
          position={[0, 2.5, -5]}
          scale={[8, 4, 1]}
        />
        {/* Surroundings: dark and warm, so metal doesn't reflect black. */}
        <Lightformer
          form="rect"
          intensity={0.3}
          color={THEME.floorBounce}
          position={[0, -3, 0]}
          scale={[12, 12, 1]}
        />
      </Environment>
    </>
  );
}
