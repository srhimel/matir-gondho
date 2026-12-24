// The হাট comes alive: people selling, people bargaining, porters, a medicine man with his ring of listeners, and all their noise.
import * as THREE from 'three';
import type { Game } from '../game.ts';
import { CAST, person, type CastId, type Look } from '../assets/characters.ts';
import { headLoad, scales } from '../assets/bazar.ts';
import { balloonBunch, medicine, shoppingBag, umbrella } from '../assets/props.ts';
import { Actor } from '../entities/actor.ts';
import { clamp, smooth } from '../core/util.ts';
import type { Text } from '../systems/missions.ts';
import { MATS, SONGS, STALLS, local } from '../world/hat.ts';
import { bn, T2 } from './tools.ts';

/** `still`: stands in a stall's own shade, so needs no shadow. */
type Shady = Actor & { cast?: boolean; still?: boolean };
type Words = [string, string];
interface Trade { /** What a shopper asks for. */ thing: Words; per: Words; ask: number; offer: number; deal: number }
interface Seller { id: string; from: CastId; change: Partial<Look>; x: number; z: number; yaw: number; pose: string; name: Words; cry?: Words; clip?: string; trade?: Trade; says: Words[]; till?: number; treat?: { bn: string; en: string; cost: number; yum: Words } ; a?: Actor; shout?: number }
interface Slot { x: number; z: number; yaw: number; s: Seller | null; pose: string; who: Shopper | null; busyOnMission?: boolean }
interface Shopper { a: Actor; slot: Slot | null; t: number; stage: number; left: number; away: number; say: number; stuck: number; woman: boolean; load?: THREE.Object3D; bag?: THREE.Object3D; brolly?: THREE.Object3D; child?: Actor; v: number; ground: boolean }

const at = (list: { kind: string; x: number; z: number; rot: number }[], kind: string) => list.find((s) => s.kind === kind)!;
const stall = (k: string) => { const s = at(STALLS, k), [x, z] = local(s, 0, k === 'rice' ? -1.2 : k === 'jilapi' ? -0.75 : -1.25); return { x, z, yaw: s.rot, pose: 'idle' }; };
const mat = (k: string) => { const s = at(MATS, k), [x, z] = local(s, 0, -0.78); return { x, z, yaw: s.rot, pose: 'floor' }; };
const T = (bnT: string, en: string): Words => [bnT, en];

/** In order of importance: a slow phone shows only the first few. */
const SELLERS: Seller[] = [
  { id: 'jilapi', from: 'kalam', change: { top: 'vest', topColor: '#efe6cf', bottomColor: '#7a3a2a', gamcha: 'head', belly: 0.3 }, ...stall('jilapi'), name: T('জিলাপিওয়ালা', 'Jilapi maker'), cry: T('গরম গরম জিলাপি! আসেন ভাই, জিলাপি!', 'Hot, hot jilapi! Come, brother, jilapi!'), clip: 'h-jilapi', trade: { thing: T('জিলাপি', 'the jilapi'), per: T('সের', 'a seer'), ask: 40, offer: 30, deal: 35 }, treat: { bn: 'জিলাপি', en: 'a jilapi', cost: 2, yum: T('মচমচে! রসে হাত চটচট করছে।', 'Crisp! My fingers are all syrup.') }, says: [T('দ্যাখ রাজু, প্যাঁচ দেওয়া সোজা কাজ না। তিন প্যাঁচের কমে জিলাপি হয় না।', "Watch, Raju, the twist isn't easy. Fewer than three loops and it's no jilapi."), T('হাটবারে দুই কড়াই তেল লাগে। আইজকা মনে হয় তিনটা লাগবো!', 'On market day I use two pans of oil. Today it may take three!')] },
  { id: 'churi', from: 'villagerF', change: { topColor: '#7a1f5a', bottomColor: '#c8408a', veil: false, hair: 'bun', jewels: true }, ...stall('churi'), name: T('চুড়িওয়ালি', 'Bangle seller'), cry: T('চুড়ি নিবেন, চুড়ি! লাল ফিতা, আলতা!', 'Bangles, bangles! Red ribbon, alta!'), clip: 'h-churi', trade: { thing: T('চুড়ি', 'the bangles'), per: T('ডজন', 'a dozen'), ask: 12, offer: 6, deal: 9 }, treat: { bn: 'মিনুর জন্য লাল ফিতা', en: 'a red ribbon for Minu', cost: 2, yum: T('মিনু দেখলে লাফাবে!', 'Minu will jump when she sees it!') }, says: [T('তোর বোনের হাতের মাপ আন। কাচের চুড়ি মাপ ছাড়া দেই না, ভাইঙা যাইবো।', "Bring me your sister's size. I don't sell glass bangles by guess, they break."), T('সব চুড়ির আওয়াজ আলাদা। কান পাইতা শোন, রিনিঝিনি!', 'Every bangle has its own sound. Listen: rini-jhini!')] },
  { id: 'greens', from: 'rahim', change: { hair: 'short', topColor: '#d8cfae', bottomColor: '#3f6b4c', belly: 0.1, gamcha: 'shoulder' }, ...mat('greens'), name: T('শাকওয়ালা', 'Greens seller'), cry: T('এই আলু, পটল, বেগুন! টাটকা সবজি, নিয়া যান!', 'Potato, pointed gourd, brinjal! Fresh vegetables!'), clip: 'h-veg', trade: { thing: T('লালশাক', 'red amaranth'), per: T('আঁটি', 'a bunch'), ask: 3, offer: 1, deal: 2 }, says: [T('ভোরে তুলছি, এখনো শিশির লাইগা আছে।', 'Picked at dawn. The dew is still on it.'), T('শাক খা, চোখের জ্যোতি বাড়বো। তখন দূর থেইকা মাস্টার দেখলেই পালাইতে পারবি!', "Eat greens and you'll see far. Then you can spot the teacher and run!")] },
  { id: 'fish', from: 'fisher', change: { top: 'vest', topColor: '#cdbf98', bottomColor: '#3a5a7a', gamcha: 'waist', hair: 'short' }, x: 64.5, z: 9.95, yaw: -0.7, pose: 'weigh', till: 13.9, name: T('মাছওয়ালা', 'Fishmonger'), cry: T('ইলিশ মাছ! পদ্মার ইলিশ! তাজা মাছ!', 'Hilsa! Hilsa from the Padma! Fresh fish!'), clip: 'h-fish', trade: { thing: T('ইলিশ', 'the hilsa'), per: T('হালি', 'for four'), ask: 200, offer: 140, deal: 170 }, says: [T('ইলিশের পেট টিপ্যা দেখ, শক্ত না? রাইতের জালের মাছ।', "Press the belly. Firm, isn't it? Caught in last night's net."), T('মাছের দাম কমাইতে কইস না, নদীরে গিয়া ক!', "Don't ask me to lower the price. Go and ask the river!")] },
  { id: 'hen', from: 'villagerM', change: { cap: false, beard: undefined, hair: 'curly', top: 'shirt', topColor: '#8a5a3a', bottomColor: '#5a6a3a', moustache: '#24150e' }, ...stall('hen'), name: T('মুরগিওয়ালা', 'Poultry seller'), trade: { thing: T('মোরগটা', 'the rooster'), per: T('জোড়া', 'a pair'), ask: 120, offer: 80, deal: 100 }, says: [T('ঐ লাল মোরগটা কাউরে দিমু না। রোজ আমারে ঘুম থেইকা তোলে।', 'That red rooster is not for sale. He wakes me every day.'), T('তোদের কালা মুরগিটা বেচবি? না? আচ্ছা, আচ্ছা, রাগ করিস না!', 'Will you sell your black hen? No? All right, all right, no need to be cross!')] },
  { id: 'mango', from: 'grandma', change: { veil: true, glasses: false, hairColor: '#8a8178', bottomColor: '#7a9a5a', topColor: '#5a3a2a' }, ...mat('mangoes'), name: T('আমওয়ালি নানি', 'Mango granny'), trade: { thing: T('আম', 'the mangoes'), per: T('সের', 'a seer'), ask: 18, offer: 10, deal: 14 }, treat: { bn: 'পাকা আম', en: 'a ripe mango', cost: 1, yum: T('মধু! একদম মধু!', 'Honey! Pure honey!') }, says: [T('নিজের গাছের আম, কারবাইড-টারবাইড নাই।', 'From my own tree. No chemicals, nothing.'), T('গাছে ঢিল মারলে আম মিষ্টি হয় না রে, কুড়াইয়া খাইলে মিষ্টি হয়।', 'Mangoes you knock down with stones are never as sweet as the ones you find.')] },
  { id: 'rice', from: 'shopkeeper', change: { top: 'punjabi', topColor: '#e8dcc0', bottomColor: '#4a5a7a', moustache: undefined, beard: '#5a504a', cap: true, belly: 0.4 }, ...stall('rice'), pose: 'weigh', name: T('চালের ব্যাপারী', 'Rice merchant'), cry: T('আসেন চাচা, আসেন! দুই টাকা কম দিয়েন!', 'Come, uncle, come! Pay two taka less!'), clip: 'h-come', trade: { thing: T('নাজিরশাইল', 'Nazirshail rice'), per: T('সের', 'a seer'), ask: 16, offer: 12, deal: 14 }, says: [T('ভাত ছাড়া বাঙালি বাঁচে? এক বস্তা চাল মানে এক মাসের শান্তি।', 'Can a Bengali live without rice? One sack is one month of peace.'), T('আমার পাল্লায় চুল পরিমাণও কম পাবি না। মাইপা দ্যাখ।', "You won't find a hair's weight missing on my scales. Check it.")] },
  { id: 'potion', from: 'bioscope', change: { hair: 'side', topColor: '#2f5f5a', topTex: undefined, bottom: 'pants', bottomColor: '#4a3a3a', gamcha: undefined, glasses: true }, x: SONGS[0], z: SONGS[1], yaw: 0, pose: 'shout', name: T('মলমওয়ালা', 'Ointment seller'), says: [T('বাত-ব্যথা, দাউদ-চুলকানি, পরীক্ষার ভয়, সব এক মলমে শেষ!', 'Rheumatism, ringworm, itching, fear of exams: one ointment ends them all!'), T('তুই ছোট মানুষ, তোরে সত্যি কথাটা কই... এইটা সরিষার তেল আর মোম।', "You're small, so I'll tell you the truth... it's mustard oil and wax.")] },
  { id: 'fruit', from: 'vendor', change: { topColor: '#3f7f5a', bottom: 'lungi', bottomColor: '#8a4a3a', gamcha: 'head' }, ...stall('fruit'), name: T('ফলওয়ালা', 'Fruit seller'), trade: { thing: T('কলা', 'the bananas'), per: T('হালি', 'for four'), ask: 6, offer: 3, deal: 4 }, treat: { bn: 'একটা সাগর কলা', en: 'a banana', cost: 1, yum: T('আহ, পেট ঠান্ডা!', 'Ah, that settles the stomach!') }, says: [T('আনারসের চোখ গোন তো দেখি। গুনতে পারলে একটা ফ্রি... না না, মজা করলাম!', "Count the pineapple's eyes. If you can, one is free... no, no, only joking!"), T('তরমুজে টোকা দে। ঢ্যাব ঢ্যাব করলে পাকা।', 'Tap the melon. If it goes dhyab-dhyab, it is ripe.')] },
  { id: 'cloth', from: 'grandpa', change: { cap: false, beard: undefined, glasses: true, hair: 'side', hairColor: '#8a8178', topColor: '#c8d4d8', wrinkles: false }, x: 59.6, z: 6.5, yaw: -0.15, pose: 'idle', name: T('কাপড়ের দোকানি', 'Cloth seller'), trade: { thing: T('গামছা', 'the gamcha'), per: T('পিস', 'each'), ask: 35, offer: 20, deal: 28 }, says: [T('টাঙ্গাইলের তাঁতের শাড়ি। তোর মারে কইস একবার আইসা ধইরা দেখতে।', 'Handloom saris from Tangail. Tell your mother to come and feel them.'), T('রং উঠবো? ধুইয়া আন, রং উঠলে পয়সা ফেরত!', "Will the colour run? Wash it. If it runs you'll have your money back!")] },
  { id: 'sweet', from: 'shopkeeper', change: { top: 'vest', topColor: '#f1ead8', bottomColor: '#a3482e', belly: 0.75, build: 1.35, gamcha: 'shoulder', hair: 'bald' }, ...stall('sweet'), name: T('ময়রা', 'Sweet maker'), trade: { thing: T('রসগোল্লা', 'the rosogolla'), per: T('সের', 'a seer'), ask: 60, offer: 45, deal: 52 }, treat: { bn: 'মুড়ির মোয়া', en: 'a puffed-rice ball', cost: 1, yum: T('কুড়মুড়! আরেকটা খেতে ইচ্ছা করে।', 'Crunch! I want another.') }, says: [T('পাস করলে মিষ্টি, ফেল করলে মুড়ি। দুইটাই আমার দোকানে আছে!', 'Sweets if you pass, puffed rice if you fail. I sell both!'), T('আমার পেট দেইখা হাসিস না, এইটাই আমার সাইনবোর্ড।', "Don't laugh at my belly. That's my signboard.")] },
  { id: 'barber', from: 'kalam', change: { topColor: '#e9e1c8', bottom: 'lungi', bottomColor: '#4a4a6a', gamcha: undefined, moustache: '#24150e' }, ...(() => { const s = at(MATS, 'barber'), [x, z] = local(s, 0, -0.32); return { x, z, yaw: s.rot, pose: 'pick' }; })(), name: T('নাপিত কাকা', 'Barber'), says: [T('আয় রাজু, বইয়া পড়। বাটি ছাঁট দিমু, দুই মিনিট!', 'Come, Raju, sit. A bowl cut, two minutes!'), T('তোর বাপেরেও আমিই প্রথম চুল কাটছিলাম। হেও তোর মতন দৌড় দিছিল!', 'I gave your father his first haircut. He ran away too, just like you!')] },
  { id: 'eggs', from: 'mother', change: { topColor: '#3a3a5a', bottomColor: '#8a6aa0' }, ...mat('eggs'), name: T('ডিমওয়ালি', 'Egg seller'), trade: { thing: T('হাঁসের ডিম', 'the duck eggs'), per: T('হালি', 'for four'), ask: 12, offer: 8, deal: 10 }, says: [T('আস্তে হাঁট বাপ! এক পাও এদিক-ওদিক হইলে সব অমলেট।', "Walk softly, son! One wrong step and it's all omelette.")] },
  { id: 'shutki', from: 'boatman', change: { gamcha: 'waist', topColor: '#b8a888', bottomColor: '#5a4a6a', beard: undefined, hair: 'short' }, ...mat('shutki'), name: T('শুঁটকিওয়ালা', 'Dried-fish seller'), trade: { thing: T('চ্যাপা শুঁটকি', 'the dried fish'), per: T('পোয়া', 'a quarter'), ask: 15, offer: 9, deal: 12 }, says: [T('গন্ধ? এইটা গন্ধ না, এইটা দাওয়াত!', "Smell? That's not a smell, that's an invitation!")] },
  { id: 'paan', from: 'villagerM', change: { cap: false, beard: '#8a8178', top: 'shirt', topColor: '#7a3a4a', hair: 'side', hairColor: '#6a625c' }, ...stall('paan'), name: T('পানওয়ালা', 'Paan seller'), trade: { thing: T('খিলি পান', 'the paan'), per: T('খিলি', 'each'), ask: 2, offer: 1, deal: 1 }, says: [T('ছোট মানুষ পান খায় না। যা, দাদির লাইগা এক খিলি নিয়া যা!', "Children don't chew paan. Here, take one for your grandmother!")] },
  { id: 'gourds', from: 'father', change: { topColor: '#d8d0b0', bottomColor: '#8a5a2a', moustache: undefined, beard: '#3a302a', gamcha: 'head' }, ...mat('gourds'), name: T('লাউওয়ালা', 'Gourd seller'), trade: { thing: T('লাউ', 'the gourd'), per: T('পিস', 'each'), ask: 12, offer: 7, deal: 9 }, says: [T('সাধের লাউ! নখ দিয়া দ্যাখ কত কচি।', 'A gourd to love! Try it with your nail, see how tender.')] },
  { id: 'bamboo', from: 'grandpa', change: { top: 'bare', bottomColor: '#7a6a4a', bottomTex: undefined, cap: false, glasses: false, gamcha: 'shoulder' }, ...mat('bamboo'), name: T('বাঁশের কারিগর', 'Bamboo craftsman'), trade: { thing: T('ডালাটা', 'the basket'), per: T('পিস', 'each'), ask: 25, offer: 15, deal: 20 }, says: [T('এই পাখা আমার হাতে বোনা। কারেন্ট গেলে বুঝবি এর দাম।', "I wove this fan myself. You'll know its worth when the power goes.")] },
  { id: 'tin', from: 'kalam', change: { topColor: '#5a6a8a', bottom: 'pants', bottomColor: '#5a5248', hair: 'curly', gamcha: undefined }, ...stall('tin'), name: T('হাঁড়িওয়ালা', 'Pots and lanterns'), trade: { thing: T('হারিকেনটা', 'the lantern'), per: T('পিস', 'each'), ask: 70, offer: 45, deal: 58 }, says: [T('ফুটা হাঁড়ি আছে? ঝালাই কইরা দেই, নতুনের মতন!', "Got a leaking pot? I'll solder it, good as new!")] },
  { id: 'pots', from: 'baul', change: { hair: 'short', hairColor: '#4a423c', beard: undefined, top: 'vest', topColor: '#d8b48a', bottomColor: '#6a4a3a', bottomTex: undefined, gamcha: 'waist' }, ...mat('pots'), name: T('কুমার', 'Potter'), trade: { thing: T('কলসিটা', 'the kolshi'), per: T('পিস', 'each'), ask: 20, offer: 10, deal: 15 }, says: [T('টোকা দে, টং কইরা বাজলে কলসি ভালো। ভোঁতা আওয়াজ মানেই ফাটা।', 'Knock on it. If it rings, the pot is good. A dull sound means a crack.')] },
];

/** The shoppers. The first in the list are the ones a slow phone still gets. */
const SHOPPERS: { from: CastId; change: Partial<Look>; bag?: boolean; load?: number; brolly?: boolean; child?: [CastId, Partial<Look>]; balloons?: boolean }[] = [
  { from: 'father', change: { top: 'shirt', topColor: '#a8b48a', bottomColor: '#6a3a3a', gamcha: 'shoulder' }, bag: true },
  { from: 'villagerF', change: { bottomColor: '#a3302a', topColor: '#d8a83a' }, child: ['sister', { topColor: '#e8b636', ribbon: '#2f8fbf' }] },
  { from: 'boatman', change: { topColor: '#c8b890', bottomColor: '#4a6a7a', beard: undefined, gamcha: 'waist' }, load: 0 },
  { from: 'grandpa', change: { topColor: '#d8e0d0' }, brolly: true },
  { from: 'jamila', change: { bottomColor: '#6a4a8a', topColor: '#e0b050' }, bag: true },
  { from: 'vendor', change: { topColor: '#d8b83a', bottom: 'lungi', bottomColor: '#3a5a4a', gamcha: 'head' }, balloons: true },
  { from: 'kalam', change: { topColor: '#e6dfd0', bottomColor: '#8a3a4a', gamcha: undefined }, bag: true },
  { from: 'fisher', change: { bottomColor: '#8a5a3a', gamcha: 'waist', hair: 'short' }, load: 1 },
  { from: 'mother', change: { topColor: '#2f4a6a', bottomColor: '#4f8a9a' }, bag: true },
  { from: 'villagerM', change: { topColor: '#c9b8d0', bottomColor: '#3a4a6a', beard: '#c9c5bc' }, bag: true },
  { from: 'montu', change: { top: 'shirt', topColor: '#4a7a9a', gamcha: undefined } },
  { from: 'villagerF', change: { bottomColor: '#5a7a3a', topColor: '#a33a3a' }, bag: true },
  { from: 'teacher', change: { topColor: '#cfd8e0', bottom: 'lungi', bottomColor: '#7a7a5a', glasses: false }, brolly: true },
  { from: 'rahim', change: { hair: 'short', topColor: '#b8c4c8', bottomColor: '#4a7a5a', gamcha: 'head', belly: 0 }, load: 2 },
  { from: 'schoolgirl', change: { topColor: '#c8452f', hair: 'pigtails', ribbon: '#e8b636' } },
  { from: 'fulbanu', change: { bottomColor: '#2f7a7a', topColor: '#e06a3a' }, bag: true },
  { from: 'kalam', change: { topColor: '#7a9a6a', bottomColor: '#5a3a5a', hair: 'curly' }, bag: true },
  { from: 'boatman', change: { top: 'punjabi', topColor: '#b8a07a', bottomColor: '#3a3a4a', gamcha: undefined, beard: '#e8e2d6', cap: true } },
  { from: 'villagerF', change: { bottomColor: '#c97a2a', topColor: '#5a2a4a' }, child: ['babu', { topColor: '#c8503a', h: 1.05, build: 1, belly: 0 }] },
  { from: 'father', change: { topColor: '#e8e0cc', bottomColor: '#7a4a2a', gamcha: 'head', moustache: undefined } , load: 4 },
  { from: 'jamila', change: { bottomColor: '#8a3a3a', topColor: '#d8c890' }, bag: true },
  { from: 'kader', change: { topColor: '#d8a03a', bottom: 'lungi', bottomColor: '#35508a' } },
  { from: 'villagerM', change: { cap: false, topColor: '#7a8ab0', beard: undefined, moustache: '#24150e', bottomColor: '#6a5a3a' }, bag: true },
  { from: 'grandma', change: { bottomColor: '#b8c8c0', glasses: false }, bag: true },
  { from: 'vendor', change: { topColor: '#8a4a6a', gamcha: undefined, bottomColor: '#3a3a3a' } },
  { from: 'rival', change: { topColor: '#4a8a5a', topTex: 'stripe', bottom: 'shorts', bottomColor: '#6a5a4a' } },
];
/** Where people stop to gossip, two by two. */
const CHATS: [number, number, number][] = [[46.6, 27.6, 0.3], [50.9, 29.6, 1.2], [47.4, 36.6, -0.4], [55, 16, 0.8], [42.4, 17.4, 0.1]];
const GOSSIP: Words[] = [T('শুনছেন, নদীর পানি বাড়তেছে।', 'Have you heard? The river is rising.'), T('ধানের দাম এইবার ভালো।', 'Rice is fetching a good price this year.'), T('পোলাডা চিঠি দিছে ঢাকা থেইকা।', 'My boy has written from Dhaka.'), T('শুক্রবার টিভিতে বাংলা সিনেমা আছে।', "There's a Bangla film on TV this Friday."), T('মাইয়ার বিয়া সামনের মাসে, দাওয়াত রইলো।', "My daughter's wedding is next month. You must come."), T('গরুটা দুধ দেওয়া কমায়া দিছে রে ভাই।', 'My cow gives less milk these days, brother.'), T('আইজ হাটে মানুষ দেখছেন? পা ফেলার জায়গা নাই!', 'Seen the crowd today? No room to put a foot down!'), T('চলেন, এক কাপ চা খাই।', "Come, let's have a cup of tea.")];
const EXITS: [number, number][] = [[28.6, 4.2], [49.6, -8], [43.4, 41.6], [70.4, 21.2], [20.6, 5.2]];
/** Existing stalls and their keepers: people shop there too, except while a mission needs the counter. */
const OLD: [number, number, number][] = [[41, 7.5, 0.1], [45.6, 7, 0], [54.8, 7, 0], [59.4, 7.8, -0.15], [63.6, 11, -0.7]];
const PITCH: Words[] = [T('ভাই ও বোনেরা! এই মলম একবার লাগাইলে...', 'Brothers and sisters! Rub this on just once...'), T('...বাত-ব্যথা, কোমর-ব্যথা, সব শ্যাষ!', '...and the aches in your joints and back are gone!'), T('আসল দাম দশ টাকা। আইজকা দশ না, আট না, মাত্র পাঁচ!', 'The real price is ten taka. Today not ten, not eight, only five!'), T('পকেট সাবধান ভাইসাব! পকেটমার থেইকা সাবধান!', 'Mind your pockets, sirs! Beware of pickpockets!'), T('যার কাজ হইবো না, পয়সা ফেরত!', "If it doesn't work, your money back!")];
/** Sellers and shoppers for low, medium and high quality. */
const MANY = [[8, 6], [13, 13], [SELLERS.length, SHOPPERS.length]];
const near = (a: { x: number; z: number }, x: number, z: number, r: number) => Math.hypot(a.x - x, a.z - z) < r;

export class Bazar {
  private g: Game; private slots: Slot[] = []; private people: Shopper[] = []; private pathT = 0; private cryT = 4; private talks = 0; private pitchN = 0; private pitchT = 3; private time = 0; private lastCry = new Map<string, number>(); private box: THREE.Group; private sitter: Actor;
  /** 0..1, how busy the হাট is right now. The sound follows it. */
  life = 0;
  constructor(g: Game) {
    this.g = g; const v = g.village, tier = clamp(g.tier, 0, 2), [nS, nB] = MANY[tier];
    SELLERS.slice(0, nS).forEach((s) => {
      const a = (s.a = this.make(s.from, s.change)); a.place(s.x, s.z, s.yaw); a.gait.idle = s.pose; (a as Shady).still = s.pose !== 'floor' && s.id !== 'potion' && s.id !== 'barber'; if (s.pose === 'weigh') a.puppet.hold(scales().build(), 'handR', [0, -0.05, 0.02], [1.75, 0, 0]);
      const d = s.pose === 'floor' ? 1.95 : s.id === 'potion' || s.id === 'barber' ? 1.5 : 3, [x, z] = local({ x: s.x, z: s.z, rot: s.yaw }, 0, d); g.add({ id: 'hat-' + s.id, x, z, r: 1.55, y: s.pose === 'floor' ? 1.3 : 1.9, label: s.treat ? T2('দোকান দেখো', 'Look at the stall') : T2('কথা বলো', 'Talk'), when: () => a.root.visible && !g.missions.active, act: () => this.visit(s) });
    });
    const add = (x: number, z: number, yaw: number, id: string | null, pose = 'pick', busyOnMission = false) => { const s = SELLERS.find((q) => q.id === id && q.a) ?? null; this.slots.push({ x, z, yaw, s, pose, who: null, busyOnMission }); };
    const KIND: Record<string, string> = { mangoes: 'mango' };
    for (const s of STALLS) for (const o of s.kind === 'paan' ? [0] : [-0.75, 0.75]) add(...local(s, o, s.kind === 'hen' || s.kind === 'rice' || s.kind === 'sweet' || s.kind === 'fruit' ? 2 : 1.6), s.rot + Math.PI, s.kind);
    for (const s of MATS) if (s.kind !== 'barber') for (const o of [-0.55, 0.6]) add(...local(s, o, 1.35), s.rot + Math.PI, KIND[s.kind] ?? s.kind, 'squat', s.kind === 'mangoes');
    OLD.forEach(([x, z, rot], i) => { for (const o of [-0.8, 0.8]) add(...local({ x, z, rot }, o, 1.75), rot + Math.PI, i === 3 ? 'cloth' : i === 4 ? 'fish' : null, 'pick', i < 3); });
    for (let i = 0; i < 5; i++) { const q = -1.05 + i * 0.52; add(SONGS[0] + Math.sin(q) * 1.9, SONGS[1] + Math.cos(q) * 1.75, q + Math.PI, 'potion', 'idle'); }
    for (const [x, z, r] of CHATS) for (const s of [-1, 1]) add(x + Math.cos(r) * 0.48 * s, z - Math.sin(r) * 0.48 * s, r - (Math.PI / 2) * s, null, 'talk');
    SHOPPERS.slice(0, nB).forEach((q, i) => {
      const a = this.make(q.from, q.change), p: Shopper = { a, slot: null, t: 0, stage: 0, left: 2 + (i % 3), away: 0, say: 0, stuck: 0, woman: ['villagerF', 'mother', 'jamila', 'fulbanu', 'schoolgirl'].includes(q.from), v: 0.95 + ((i * 7) % 5) * 0.09, ground: true };
      if (q.bag) { p.bag = a.puppet.hold(shoppingBag().build(), 'handL', [0.02, -0.52, 0.03]); p.bag.scale.setScalar(0.85); } if (q.load !== undefined) { p.load = headLoad(q.load).build(); p.load.scale.setScalar(0.92); a.puppet.bones.head.add(p.load); p.load.position.y = (q.change.head ?? CAST[q.from].look.head ?? 0.165) * 1.95; a.gait.idle = a.gait.walk = 'load'; p.ground = false; }
      if (q.brolly) { p.brolly = a.puppet.hold(umbrella().build(), 'handR', [0, -0.05, 0.02], [1.82, 0, 0]); p.brolly.scale.setScalar(0.95); } if (q.balloons) { const b = a.puppet.hold(balloonBunch().build(), 'handR', [0, -0.05, 0.02], [1.82, 0, 0]); b.scale.setScalar(0.8); p.ground = false; } if (q.balloons || q.brolly) { a.gait.idle = a.gait.walk = 'umbrella'; }
      if (q.child) { p.child = this.make(...q.child); p.child.place(0, 0); } this.people.push(p); this.enter(p, true);
    });
    // the medicine man's case, and the customer under the barber's hands
    this.box = new THREE.Group(); const lid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.44), new THREE.MeshLambertMaterial({ color: '#7a2f24' })); lid.position.y = 0.3; this.box.add(lid); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.4), new THREE.MeshLambertMaterial({ color: '#5a4030' })); l.position.set(s * 0.28, 0.14, 0); this.box.add(l); } for (let i = 0; i < 8; i++) { const b = medicine().build(); b.position.set(-0.26 + (i % 4) * 0.17, 0.35, i < 4 ? -0.09 : 0.1); this.box.add(b); } this.box.position.set(SONGS[0] + 0.55, v.y(...SONGS), SONGS[1] + 0.5); this.box.rotation.y = -0.4; g.scene.add(this.box);
    const c = at(MATS, 'barber'), [cx, cz] = local(c, 0, 0.27); this.sitter = this.make('villagerM', { cap: false, beard: undefined, hair: 'messy', top: 'bare', bottomColor: '#5a7a8a' }); this.sitter.place(cx, cz, c.rot); this.sitter.gait.idle = 'squat'; this.sitter.lift = 0.06;
  }
  private make(id: CastId, change: Partial<Look>) { const a = new Actor(person({ ...CAST[id].look, ...change }, true), this.g.village); a.ghost = true; a.gait.stride = 1.35; a.root.visible = false; this.g.scene.add(a.root); return a; }
  private get rain() { return this.g.atmo.now.rain > 0.3; }
  /** হাটবার: Saturday and Tuesday. Day 1 of the story is a Saturday; mother's shopping mission is always on a hat day. */
  private get hatDay() { const d = (this.g.save.day - 1) % 7; return d === 0 || d === 3 || this.g.missions.active?.id === 'shopping'; }
  /** The share of shoppers about at this hour. */
  private crowd() { const h = this.g.hour, w = smooth(6.6, 8.4, h) * (1 - smooth(17.2, 18.4, h)); return this.rain ? w * 0.3 : w * (this.hatDay ? 1 : 0.62) * (h > 12.6 && h < 14.6 ? 0.7 : 1); }
  /** Come in from one of the roads, or simply be there already. */
  private enter(p: Shopper, now = false) { p.away = 0; p.left = 2 + Math.floor(Math.random() * 3); const f = this.g.player.pos, s = now ? this.pick(p) : null; if (s) { this.sit(p, s); p.a.place(s.x, s.z, s.yaw); p.t = 3 + Math.random() * 9; p.stage = 9; } else { const E = EXITS.filter(([x, z]) => !near(f, x, z, 19)), [x, z] = E[Math.floor(Math.random() * E.length)] ?? EXITS[0]; p.a.place(x + Math.random() - 0.5, z + Math.random() - 0.5); this.go(p); } if (p.child) p.child.place(p.a.pos.x + 0.5, p.a.pos.z + 0.3); }
  private pick(p: Shopper) { const m = this.g.missions.active, S = this.slots.filter((s) => !s.who && s !== p.slot && !(m && s.busyOnMission) && (p.ground || s.pose !== 'squat')); return S[Math.floor(Math.random() * S.length)] ?? null; }
  private sit(p: Shopper, s: Slot | null) { if (p.slot) p.slot.who = null; p.slot = s; if (s) s.who = p; }
  private go(p: Shopper) { const s = p.left-- > 0 ? this.pick(p) : null; this.sit(p, s); p.stage = 0; p.say = 0; p.stuck = 0; const E = EXITS[Math.floor(Math.random() * EXITS.length)], [x, z] = s ? [s.x, s.z] : E; if (!s) p.stage = -1; this.stand(p); p.a.goTo(x, z, p.v); }
  private stand(p: Shopper) { if (p.ground && !p.brolly) p.a.gait.idle = 'idle'; p.a.puppet.face('calm'); }

  /** One line above someone's head. Only a few at a time, and only close by. */
  private speak(a: Actor, w: Words, sec: number, pitch: number) { const g = this.g; a.puppet.talk(Math.min(1.6, sec)); if (g.mini || g.state !== 'play' || g.missions.active || !near(g.player.pos, a.pos.x, a.pos.z, 9) || this.talks >= 2) return; this.talks++; void g.wait(sec).then(() => this.talks--); g.label('hat-' + a.root.id, () => [a.pos.x, a.pos.y + (a.gait.idle === 'floor' || a.gait.idle === 'squat' ? 1.15 : a.puppet.height + 0.3), a.pos.z], `${w[0]}<span class="en">${w[1]}</span>`, 'bubble', sec); g.sound.talk(pitch); }
  private shop(p: Shopper, dt: number) {
    const s = p.slot!, a = p.a, q = s.s, t = q?.trade, sell = q?.a, pitch = p.woman ? 260 : 170; a.goalYaw = s.yaw; if (p.ground && !p.brolly) a.gait.idle = s.pose; p.t -= dt; if (p.t > 0) return; p.t = 2.5; p.stage++;
    if (!t || !sell || !sell.root.visible) { if (p.stage === 1) { p.t = 4 + Math.random() * 4; if (s.pose === 'talk') this.speak(a, GOSSIP[Math.floor(Math.random() * GOSSIP.length)], 2.8, pitch); return; } if (p.stage < 4 && s.pose === 'talk') { p.t = 3 + Math.random() * 4; if (Math.random() < 0.7) this.speak(a, GOSSIP[Math.floor(Math.random() * GOSSIP.length)], 2.8, pitch); return; } this.go(p); return; }
    const near6 = near(this.g.player.pos, a.pos.x, a.pos.z, 11), n = (v: number) => bn(v), V = p.a.root.id % 3;
    switch (p.stage) {
      case 1: p.t = 1.2 + Math.random() * 2; break;
      case 2: this.speak(a, [`${t.thing[0]} কত?`, `How much ${t.thing[1].endsWith('s') ? 'are' : 'is'} ${t.thing[1]}?`], 2.3, pitch); break;
      case 3: this.speak(sell, [`${t.per[0]} ${n(t.ask)} টাকা।`, `${t.ask} taka ${t.per[1]}.`], 2.3, 150); break;
      case 4: if (p.woman && near6 && V === 0) this.cry('h-dear', a.pos.x, a.pos.z, 0.8); this.speak(a, V === 0 ? [`এত দাম? ${n(t.offer)} টাকায় দিবা?`, `So much? Will you take ${t.offer}?`] : V === 1 ? [`${n(t.offer)} টাকা দিমু। দিলে দেও।`, `I'll give ${t.offer}. Take it or leave it.`] : [`ওই দোকানে তো ${n(t.offer)} টাকা!`, `The other stall asks ${t.offer}!`], 2.5, pitch); break;
      case 5: this.speak(sell, V === 0 ? [`আচ্ছা, ${n(t.deal)} দেন। শেষ কথা!`, `All right, ${t.deal}. My last word!`] : V === 1 ? [`আপনের লাইগা ${n(t.deal)}। আর কম হইবো না।`, `For you, ${t.deal}. No less than that.`] : [`জিনিস দ্যাখেন আগে! ${n(t.deal)} দিয়েন।`, `Look at the quality first! Give me ${t.deal}.`], 2.5, 150); break;
      case 6: if (near6) this.g.sound.coins(this.gain(a.pos.x, a.pos.z), this.pan(a.pos.x, a.pos.z)); if (Math.random() < 0.6) { this.speak(a, ['দেন তাইলে।', 'Go on then.'], 1.8, pitch); a.puppet.face('happy'); sell.puppet.face('happy'); } else { this.speak(a, ['থাক, পরে আসুম।', "Never mind, I'll come back."], 1.8, pitch); sell.puppet.face('sad'); } p.t = 1.8; break;
      default: sell.puppet.face('calm'); this.go(p);
    }
  }
  private gain(x: number, z: number) { const f = this.g.rig.focus; return 1 - smooth(3, 26, Math.hypot(f.x - x, f.z - z)); }
  private pan(x: number, z: number) { const f = this.g.rig.focus, y = this.g.rig.yaw; return clamp(((x - f.x) * Math.cos(y) - (z - f.z) * Math.sin(y)) / 12, -0.85, 0.85); }
  private cry(clip: string, x: number, z: number, v = 1) { if (this.time - (this.lastCry.get(clip) ?? -99) < 24) return false; this.lastCry.set(clip, this.time); this.g.sound.cry(clip, this.gain(x, z) * v, this.pan(x, z)); return true; }

  /** Raju at a stall: a word with the seller, and something small if he has the money. */
  private async visit(s: Seller) {
    const g = this.g, a = s.a!, p = g.player, name: Text = { bn: s.name[0], en: s.name[1] }, who = { name, actor: a }, L = (b: string, e: string, face?: 'happy' | 'sad' | 'angry' | 'wow') => ({ who: 'raju' as CastId, bn: b, en: e, face, as: who }), R = (b: string, e: string, face?: 'happy' | 'sad' | 'angry' | 'wow') => ({ who: 'raju' as CastId, bn: b, en: e, face });
    const k = 'hat-' + s.id, n = (g.save.items[k] = (g.save.items[k] ?? 0) + 1); p.face(a.pos.x, a.pos.z); if (a.gait.idle === 'idle') a.face(p.pos.x, p.pos.z); g.hold(); g.rig.talk(p.pos, a.pos); await g.talk([L(...s.says[(n - 1) % s.says.length], 'happy')], undefined, true);
    if (s.id === 'barber' && n % 2 === 1) await g.talk([R('না না কাকা, আরেকদিন!', 'No, no, uncle, another day!', 'wow')], undefined, true);
    const t = s.treat; if (t) {
      const taka = g.save.items.taka ?? 0, day = 'gift-' + s.id;
      if (taka >= t.cost) { const [c] = await g.ui.choose(T2(`তোমার কাছে ${bn(taka)} টাকা আছে`, `You have ${taka} taka`), [{ id: 'buy', bn: `${t.bn} নাও (${bn(t.cost)} টাকা)`, en: `Buy ${t.en} (${t.cost} taka)` }, { id: 'no', bn: 'আজকে না', en: 'Not today' }], 1, true); if (c === 'buy') { g.save.items.taka = taka - t.cost; g.sound.coins(0.8, 0); await this.taste(s, t, who); } }
      else if (s.id !== 'churi' && g.save.items[day] !== g.save.day) { g.save.items[day] = g.save.day; await g.talk([R('টাকা তো নাই চাচা...', 'I have no money...', 'sad'), L('মুখ শুকনা ক্যান? নে, এইটা ভাঙা, তুই খা।', "Why the long face? Here, this one's broken. You have it.", 'happy')], undefined, true); await this.taste(s, t, who); }
      else await g.talk([R('টাকা তো নাই। দেখতেই ভালো লাগে।', "I have no money. It's nice just to look.")], undefined, true);
      g.persist();
    }
    a.goalYaw = s.yaw; a.puppet.face('calm'); await g.release();
  }
  private async taste(s: Seller, t: NonNullable<Seller['treat']>, _who: unknown) { const g = this.g; if (s.id === 'churi') { g.save.friends.sister = (g.save.friends.sister ?? 0) + 2; g.sound.ui('good'); } else { g.sound.munch(); await g.wait(0.5); } g.player.puppet.face('happy'); await g.talk([{ who: 'raju' as CastId, bn: t.yum[0], en: t.yum[1], face: 'happy' }], undefined, true); }

  tick(dt: number) {
    const g = this.g, p = g.player.pos, f = g.rig.focus, title = g.state === 'title', close = !title && p.z < 300 && near(f, 50, 20, 74), h = g.hour, open = h > 6.8 && h < 18.3; this.time += dt; this.pathT -= dt;
    const want = this.crowd(), [nS, nB] = MANY[clamp(g.tier, 0, 2)], n = Math.round(Math.min(nB, this.people.length) * want); this.life = title || p.z > 300 ? 0 : want * (this.rain ? 0.5 : 1);
    const cam = g.rig.cam.position, film = g.rig.mode !== 'follow', cx = f.x - cam.x, cz = f.z - cam.z, cl = cx * cx + cz * cz || 1; const inWay = (a: Actor, r: number) => { if (!film) return false; const u = clamp(((a.pos.x - cam.x) * cx + (a.pos.z - cam.z) * cz) / cl), q = Math.hypot(cam.x + cx * u - a.pos.x, cam.z + cz * u - a.pos.z); return q < r || near(cam, a.pos.x, a.pos.z, 2.6); };
    const show = (a: Actor, on: boolean, step: number) => { const d = Math.hypot(f.x - a.pos.x, f.z - a.pos.z), v = on && close && d < 58; a.root.visible = v; const sh = v && d < 15 && !(a as Shady).still; if (sh !== (a as Shady).cast) { (a as Shady).cast = sh; a.root.traverse((o) => { o.castShadow = sh; }); } if (v || a.moving) a.update(step, v && (d < 30 || ((this.time * 12) | 0) % 2 === a.root.id % 2)); };
    for (const [i, s] of SELLERS.entries()) { const a = s.a; if (!a) continue; const on = open && i < nS && !(s.till && h > s.till) && !(this.rain && s.pose === 'floor' && !['greens', 'eggs', 'mango', 'shutki'].includes(s.id)); if (s.shout && (s.shout -= dt) <= 0) { s.shout = 0; a.gait.idle = s.pose; } show(a, on && !(film && s.id === 'potion' && inWay(a, 0.8)), dt); }
    const pot = SELLERS.find((s) => s.id === 'potion')!, barber = SELLERS.find((s) => s.id === 'barber')!; this.box.visible = !!pot.a?.root.visible; show(this.sitter, !!barber.a && open && !this.rain, dt); if (!close) { // nobody is looking: let the hour decide who is there when Raju comes back
      this.people.forEach((q, i) => { q.a.root.visible = false; if (q.child) q.child.root.visible = false; if (i >= n) { this.sit(q, null); q.a.path = []; q.away = 2 + i * 0.7; } else if (q.away > 0 || q.stage === -1 || !q.slot || (g.missions.active && q.slot.busyOnMission)) { q.a.path = []; this.enter(q, true); } }); return;
    }
    this.people.forEach((q, i) => {
      const a = q.a; if (q.away > 0) { a.root.visible = false; if (q.child) q.child.root.visible = false; if ((q.away -= dt) <= 0) { if (i < n) this.enter(q); else q.away = 3 + Math.random() * 4; } return; }
      if (i >= n && q.stage >= 0) { q.left = 0; this.go(q); }
      if (q.slot?.busyOnMission && g.missions.active) this.go(q);
      if (!a.moving) { if (q.stage === -1) { if (!near(p, a.pos.x, a.pos.z, 15)) { q.away = 2 + Math.random() * 10; } else { q.left = 2; q.stage = 0; this.go(q); } } else if (q.slot && near(a.pos, q.slot.x, q.slot.z, 1.2)) this.shop(q, dt); else if (this.pathT < 0 && (q.stuck += 1) > 0) { this.pathT = 0.2; if (q.stuck > 3) { q.left = Math.max(q.left, 1); this.go(q); } else a.goTo(q.slot?.x ?? 50, q.slot?.z ?? 16, q.v); } }
      // people step round each other, and round Raju
      let px = 0, pz = 0; const push = (x: number, z: number, r: number) => { const dx = a.pos.x - x, dz = a.pos.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-3) { const k = (r - d) / d; px += dx * k - dz * k * 0.6; pz += dz * k + dx * k * 0.6; } }; if (a.moving) for (const o of this.people) if (o !== q && !o.away) push(o.a.pos.x, o.a.pos.z, 0.62); push(p.x, p.z, a.moving ? 0.8 : 0.5); if (px || pz) { const m = Math.min(1, dt * 3.5), c = { x: a.pos.x + px * m, z: a.pos.z + pz * m }; if (!g.village.solid.blocked(c.x, c.z, 0.2)) { a.pos.x = c.x; a.pos.z = c.z; } }
      show(a, !inWay(a, 0.9), dt); if (q.brolly) q.brolly.visible = true;
      if (q.child) { const c = q.child, tx = a.pos.x - Math.sin(a.yaw + 0.9) * 0.62, tz = a.pos.z - Math.cos(a.yaw + 0.9) * 0.62, d = Math.hypot(tx - c.pos.x, tz - c.pos.z); if (d > 0.22) c.walk((tx - c.pos.x) / d, (tz - c.pos.z) / d, Math.min(1.9, 0.5 + d * 1.6), dt); else c.walk(0, 0, 0, dt); show(c, a.root.visible, dt); }
    });
    if (!open) return;
    // someone calls out his goods
    const quiet = g.state !== 'play' || !!g.mini; if ((this.cryT -= dt) < 0) { this.cryT = 5 + Math.random() * 6; const S = SELLERS.filter((s) => s.clip && s.a?.root.visible && near(p, s.x, s.z, 19) && this.time - (this.lastCry.get(s.clip) ?? -99) > 24), s = S[Math.floor(Math.random() * S.length)]; if (s && !quiet && this.cry(s.clip!, s.x, s.z)) { const a = s.a!; a.puppet.talk(3.4); if (s.pose === 'idle') { a.gait.idle = 'shout'; s.shout = 3.2; } if (near(p, s.x, s.z, 12) && !g.missions.active) g.label('hat-cry', () => [a.pos.x, a.pos.y + (s.pose === 'floor' ? 1.15 : a.puppet.height + 0.3), a.pos.z], `${s.cry![0]}<span class="en">${s.cry![1]}</span>`, 'bubble', 3.6); } }
    if (pot.a?.root.visible && (this.pitchT -= dt) < 0) { this.pitchT = 3.4; pot.a.gait.idle = this.pitchN % 3 === 1 ? 'talk' : 'shout'; if (near(p, ...SONGS, 8)) this.speak(pot.a, PITCH[this.pitchN % PITCH.length], 3, 190); else pot.a.puppet.talk(1.6); this.pitchN++; }
  }
}
