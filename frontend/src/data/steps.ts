import type { Step } from '../types/api';
import type { PartName } from './parts';

// Simulation step metadata (from the Figma template). No levels.
export type IconKey = 'mouse' | 'ssd' | 'ram' | 'cpu' | 'gpu' | 'monitor';

export interface StepMeta {
  id: Step['id'];
  title: string; // step title (bar)
  component: string; // short part tag (bar)
  stageLabel: string; // name on the "stage" (right panel)
  part: PartName; // the related part (for the one-line description from parts.ts)
  icon: IconKey;
  descTop: string; // description part 1: context, "what happens" (top)
  descBottom: string; // description part 2: detail, "how it works" (bottom)
}

export const stepMeta: StepMeta[] = [
  {
    id: 'ssd',
    title: 'Reading from the drive',
    component: 'SSD',
    stageLabel: 'SSD',
    part: 'SSD',
    icon: 'ssd',
    descTop:
      'You typed some text. Now let’s follow what happens to it inside the computer. The journey starts on the drive, because that’s where the computer loads the program that will show your text on the screen.',
    descBottom:
      'To a computer, letters are numbers.\nEvery character of your text is stored on the drive as a byte. Here you can see which number stands for which letter.',
  },
  {
    id: 'ram',
    title: 'Loading into memory',
    component: 'RAM',
    stageLabel: 'RAM',
    part: 'RAM',
    icon: 'ram',
    descTop:
      'The drive is slow, so before the processor starts work, your text and the program are copied into RAM, the computer’s fast working memory.',
    descBottom:
      'In RAM every byte gets its own address, like a house number on a street. That lets the processor reach any letter instantly, knowing only its address.',
  },
  {
    id: 'cpu-decode',
    title: 'Decoding instructions',
    component: 'CPU',
    stageLabel: 'Processor (CPU)',
    part: 'CPU',
    icon: 'cpu',
    descTop:
      'A program is a list of commands for the processor, written as numbers (machine code). The processor reads them from memory one by one.',
    descBottom:
      'The processor decodes each number into an instruction: a simple command like “move data” or “print text”. The highlighted instruction is the one running right now.',
  },
  {
    id: 'text-encode',
    title: 'Text as numbers',
    component: 'CPU',
    stageLabel: 'Processor (CPU)',
    part: 'CPU',
    icon: 'cpu',
    descTop:
      'How does the computer know that the number 72 is the letter “H”? \nFrom an agreed encoding, UTF-8, which gives every letter a number.',
    descBottom:
      'The processor only works with zeros and ones, so every number is really a string of bits. \nA plain letter takes 1 byte (8 bits), while accented letters like é take 2 bytes.',
  },
  {
    id: 'raster',
    title: 'Rasterization',
    component: 'GPU',
    stageLabel: 'Graphics card (GPU)',
    part: 'GPU',
    icon: 'gpu',
    descTop:
      'A monitor doesn’t understand letters. All it can do is light up dots. So the graphics card first has to turn the text into a picture.',
    descBottom:
      'Each letter is drawn from tiny squares called pixels, like on graph paper. \nA lit pixel is 1, an unlit one is 0.',
  },
  {
    id: 'display',
    title: 'Display',
    component: 'Monitor',
    stageLabel: 'Monitor',
    part: 'Monitor',
    icon: 'monitor',
    descTop:
      'The finished picture, the pixel grid from the previous step, travels to the monitor through the video cable.',
    descBottom:
      'The monitor lights up pixels and refreshes the picture many times per second. \nHere your text appears on the screen character by character, just as the computer prints it.',
  },
];
