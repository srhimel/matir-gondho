// What the grown-up Raju says over the pictures. Times are seconds into the clip src/audio/n-<id>.mp3, so a new recording needs new times.
import type { Text } from '../systems/missions.ts';
export interface Tale { sec: number; lines: [number, Text][] }
export const TALES = {
  open: { sec: 15.8, lines: [
    [0, { bn: 'উনিশশো ছিয়ানব্বই সাল। গ্রামের নাম শিমুলতলী।', en: 'Nineteen ninety-six. The village is called Shimultoli.' }],
    [4.1, { bn: 'গরমের ছুটি মাত্র শুরু হয়েছে।', en: 'The summer holidays have only just begun.' }],
    [7.8, { bn: 'চোখ বন্ধ করলে আজও সেই সকালগুলো দেখতে পাই।', en: 'When I close my eyes I can still see those mornings.' }],
    [11.55, { bn: 'মাটির চুলার ধোঁয়া, মোরগের ডাক, আর মায়ের গলা।', en: "Smoke from the clay stove, the rooster's crow, and my mother's voice." }]] },
  // word for word from the storyboard
  end: { sec: 12.6, lines: [
    [0, { bn: 'ছোটবেলায় মনে হতো, বড় হলে কত কিছু করবো।', en: 'When we were small we thought of all the things we would do when we grew up.' }],
    [5.2, { bn: 'তখন বুঝিনি, এই ছোট ছোট দিনগুলোই একদিন জীবনের সবচেয়ে বড় স্মৃতি হয়ে থাকবে।', en: "We didn't know then that these small days would one day be the biggest memories of our lives." }]] },
} satisfies Record<string, Tale>;
