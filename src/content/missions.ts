// All 27 missions from the storyboard, in order. A mission becomes playable when its `steps` are written.
import type { Mission, Text } from '../systems/missions.ts';
import type { Game } from '../game.ts';
import { cows } from './m01-cows.ts';
import { plough } from './m02-plough.ts';
import { water } from './m03-water.ts';
import { friends } from './m04-friends.ts';
import { football5 } from './m05-football.ts';
import { marbles } from './m06-marbles.ts';
import { kites } from './m07-kite.ts';
import { hide } from './m08-hide.ts';
import { rod } from './m09-rod.ts';
import { net } from './m10-net.ts';
import { lostball } from './m11-ball.ts';
import { boat } from './m12-boat.ts';
import { cart } from './m13-cart.ts';
import { shopping } from './m14-shopping.ts';
import { letter15 } from './m15-letter.ts';
import { tea } from './m16-tea.ts';
import { chickens } from './m17-chickens.ts';
import { boats } from './m18-boats.ts';
import { neighbor } from './m19-neighbor.ts';
import { mangostorm } from './m20-mango.ts';
import { late } from './m21-late.ts';
import { homework } from './m22-homework.ts';
import { playground } from './m23-playground.ts';
import { picnic } from './m24-picnic.ts';
import { prepare } from './m25-prepare.ts';
import { fair } from './m26-fair.ts';
import { sister } from './m27-sister.ts';
export type GameMission = Mission<Game>;
export const CHAPTERS: { no: number; title: Text; season: Text; days: Text }[] = [
  { no: 1, title: { bn: 'সকালের গ্রাম', en: 'A village morning' }, season: { bn: 'জ্যৈষ্ঠ', en: 'Early summer' }, days: { bn: 'দিন ১–২', en: 'Days 1–2' } },
  { no: 2, title: { bn: 'বন্ধুদের সাথে', en: 'Childhood adventures' }, season: { bn: 'জ্যৈষ্ঠ', en: 'Summer' }, days: { bn: 'দিন ৩–৫', en: 'Days 3–5' } },
  { no: 3, title: { bn: 'পুকুর আর মাছ ধরা', en: 'The pond and the river' }, season: { bn: 'জ্যৈষ্ঠ', en: 'Summer' }, days: { bn: 'দিন ৬–৮', en: 'Days 6–8' } },
  { no: 4, title: { bn: 'গ্রামের পথেঘাটে', en: 'The village road' }, season: { bn: 'জ্যৈষ্ঠ', en: 'Late summer' }, days: { bn: 'দিন ৯–১২', en: 'Days 9–12' } },
  { no: 5, title: { bn: 'বর্ষার দিন', en: 'Rainy season' }, season: { bn: 'আষাঢ়', en: 'Monsoon' }, days: { bn: 'দিন ১৩–১৬', en: 'Days 13–16' } },
  { no: 6, title: { bn: 'স্কুলের দিন', en: 'School days' }, season: { bn: 'শরৎ', en: 'Autumn' }, days: { bn: 'দিন ১৭–২০', en: 'Days 17–20' } },
  { no: 7, title: { bn: 'গ্রামের মেলা', en: 'The village festival' }, season: { bn: 'পৌষ', en: 'Winter' }, days: { bn: 'দিন ২১–২৫', en: 'Days 21–25' } },
];
const m = (no: number, id: string, chapter: number, area: string, bn: string, en: string, bbn: string, ben: string, more: Partial<GameMission> | boolean = {}): GameMission => ({ id, no, chapter, area, title: { bn, en }, brief: { bn: bbn, en: ben }, ...(typeof more === 'boolean' ? { optional: more } : more) });
export const MISSIONS: GameMission[] = [
  m(1, 'cows', 1, 'cowshed', 'গরু মাঠে নেওয়া', 'Take the cows to the field', 'লালি আর ধলিকে সবজি বাগান বাঁচিয়ে মাঠে নিয়ে যাও।', 'Lead Lali and Dholi past the vegetable garden to the green field.', cows),
  m(2, 'plough', 1, 'paddy', 'বাবাকে হাল চাষে সাহায্য', 'Help father plough', 'গামছা আর পানি নিয়ে বাবার কাছে যাও, বলদ সামলাও।', 'Bring water and a gamcha, then guide the oxen down each row.', plough),
  m(3, 'water', 1, 'home', 'নলকূপ থেকে পানি আনা', 'Water from the tube well', 'কলসি ভরো, এক ফোঁটাও যেন না পড়ে।', 'Fill the pitcher and carry it without spilling.', water),
  m(4, 'friends', 2, 'banyan', 'বন্ধুদের খোঁজে', 'Find your friends', 'বাবু, মন্টু আর কাদের কোথায়?', 'Where are Babu, Montu and Kader?', friends),
  m(5, 'football', 2, 'pasture', 'গ্রামের ফুটবল', 'Village football', 'দল বানাও, গোল দাও, তারপর দৌড়াও!', 'Pick a team, score, then run from Rahim Chacha.', football5),
  m(6, 'marbles', 2, 'banyan', 'গুলি খেলা', 'Marbles', 'টিপ করো, রঙিন মার্বেল জিতে নাও।', 'Aim well and win the coloured ones.', marbles),
  m(7, 'kite', 2, 'school', 'ঘুড়ি ওড়ানো', 'Kite flying', 'ঘুড়ি বানাও, সেলিমের ঘুড়ি কাটো।', "Build a kite and cut Selim's.", kites),
  m(8, 'hide', 2, 'home', 'লুকোচুরি', 'Hide and seek', 'খড়ের গাদা, বাঁশঝাড়, কোথায় লুকাবে?', 'Haystack or bamboo grove: where will you hide?', hide),
  m(9, 'rod', 3, 'pond', 'বড়শি দিয়ে মাছ ধরা', 'Fishing with a rod', 'ফাতনা ডুবলেই টান দাও।', 'Pull when the bobber dips.', rod),
  m(10, 'net', 3, 'pond', 'জাল দিয়ে মাছ ধরা', 'Fishing with a net', 'সবাই মিলে জাল টানো।', 'Haul the net together.', net),
  m(11, 'lostball', 3, 'pond', 'হারানো ফুটবল', 'The lost football', 'বল পুকুরে! পা পিছলালেই ঝপাং।', 'The ball is in the pond. Mind your balance.', lostball),
  m(12, 'boat', 3, 'ghat', 'নৌকা ভ্রমণ', 'Boat adventure', 'খাল ধরে লুকানো মাছের আড্ডা খুঁজে বের করো।', 'Follow the canal to a hidden fishing spot.', boat),
  m(13, 'cart', 4, 'market', 'গরুর গাড়ি ঠেলা', 'Push the bullock cart', 'কাদায় আটকে গেছে, এক দুই তিন, ঠেলো!', 'Stuck in the mud. One, two, three, push!', cart),
  m(14, 'shopping', 4, 'market', 'বাজার করা', 'Groceries from the market', 'মায়ের ফর্দ মিলিয়ে দরদাম করে কেনো।', "Work through mother's list and bargain.", shopping),
  m(15, 'letter', 4, 'school', 'চিঠি পৌঁছানো', 'Deliver a letter', 'পুরোনো সাইকেলে চড়ে চিঠি পৌঁছে দাও।', 'Ride the old bicycle with a handwritten letter.', letter15),
  m(16, 'tea', 4, 'tea', 'চায়ের দোকান', 'The tea stall', 'দাদুর ওষুধ নাও, আড্ডা শোনো, ক্যারাম খেলো।', "Fetch Dadu's medicine, listen in, play carrom.", tea),
  m(17, 'chickens', 5, 'home', 'মুরগি বাঁচাও', 'Save the chickens', 'বৃষ্টি নেমেছে, মুরগিগুলো খোঁয়াড়ে তোলো।', 'The rain is here. Get them back in the coop.', chickens),
  m(18, 'paperboats', 5, 'banyan', 'কাগজের নৌকা', 'Paper boats', 'কার নৌকা আগে যায়?', 'Whose boat goes furthest?', boats),
  m(19, 'neighbor', 5, 'home', 'প্রতিবেশীকে সাহায্য', 'Help the neighbour', 'উঠানের পানি নামার পথ করে দাও।', 'Dig a channel and drain the courtyard.', neighbor),
  m(20, 'mangostorm', 5, 'orchard', 'ঝড়ে আম কুড়ানো', 'The mango storm', 'কালবৈশাখীতে আম পড়ছে, ডাল দেখে!', 'Mangoes are falling. Watch for branches.', mangostorm),
  m(21, 'late', 6, 'school', 'স্কুলে দেরি!', "Don't be late for school", 'জামা, বই, পেন্সিল, দৌড়!', 'Uniform, books, pencils, run!', late),
  m(22, 'homework', 6, 'school', 'হারানো বাড়ির কাজ', 'The missing homework', 'হেডস্যার আসার আগেই খাতা খুঁজে পেতে হবে।', 'Find the notebook before the headmaster arrives.', homework),
  m(23, 'playground', 6, 'school', 'স্কুলের মাঠ', 'School playground', 'কাবাডি, দৌড়, লাঠিখেলা।', 'Kabaddi, races and stick games.', playground),
  m(24, 'picnic', 6, 'pond', 'বনভোজন', 'The school picnic', 'চাঁদা তোলো, রান্না করো, ছবি তোলো।', 'Chip in, cook, and take a group photo.', picnic),
  m(25, 'prepare', 7, 'home', 'মেলার প্রস্তুতি', 'Prepare for the fair', 'মাকে সাহায্য করো, বাবার অনুমতি নাও।', "Help mother and get father's permission.", prepare),
  m(26, 'fair', 7, 'fair', 'মেলায় ঘোরা', 'Explore the fair', 'নাগরদোলা, বেলুন, ঝালমুড়ি।', 'The wheel, balloons and jhalmuri.', fair),
  m(27, 'sister', 7, 'fair', 'হারানো বোন', 'Find your lost sister', 'ভিড়ের মধ্যে মিনু কোথায়?', 'Where did Minu go in the crowd?', sister),
];
