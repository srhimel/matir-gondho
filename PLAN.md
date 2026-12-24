# মাটির গন্ধ: development plan

Source: *Game Storyboard: মাটির গন্ধ, The 90s Village Life* (7 chapters, 27 missions).
Status: **Phase 1 and all 27 missions, with the closing scene, complete.** Next: **polish after a real play-through**

## 1. What the storyboard asks for

| Area | Requirement | How it is met |
|---|---|---|
| Feel | A childhood memory album, no villain, time to do nothing | Album fills with real snapshots; you can just sit at the ghat, jetty or banyan |
| World | One connected village, 10 areas, revisitable | One 184 × 140 m map, no loading; 12 named places |
| Look | 2.5D, 3D-style world, soft shadows, hand-painted textures, slight cartoon proportions | Three.js scene, every model and texture made in code |
| Light and weather | Dawn mist, golden afternoon, monsoon, storm, winter fog | Full day cycle and 6 weathers that affect light, wind, ground, water and sound |
| Characters | Raju, family, Babu, Montu, Kader, neighbours | 21 characters with 25 shared animations and 8 facial expressions |
| Systems | Friendship, family, reputation, collection, exploration, time, seasons, album | Exploration, album, seasons, time and save are live; friendship, reputation and collected things are counted |
| Platform | Browser first (your instruction) | One HTML file, desktop and phone |

## 2. Problems found in the storyboard, and the fix used in this plan

1. **The calendar does not fit.** 25 days cannot hold summer, monsoon, school term and winter fog. Chapters keep their day count, but time skips between them: 1–4 in জ্যৈষ্ঠ, 5 in আষাঢ়, 6 in শরৎ, 7 in পৌষ. This also makes the finale a পৌষ মেলা, which brings in the winter fog and pitha.
2. **Mango storm (20) is listed under monsoon.** কালবৈশাখী comes before the rains and mangoes are nearly over by আষাঢ়. It becomes the opening of Chapter 5: the last summer storm that brings the monsoon.
3. **Kite flying (7) needs a rooftop**, but the houses have sloping tin roofs. Raju flies from the roof of the school instead.
4. **"Grandfather" (16) is not in the family list.** He is হাশেম দাদু, the village elder at the tea stall.
5. **School (6) and "vacation just started" (1)** clash unless time passes. The skip after Chapter 5 solves it.
6. **"2D sprites" for characters.** The people are real 3D models instead. Ploughing, rope pulling, rowing and kabaddi need many angles, and 3D figures take the sunset light properly.
7. **Azaan in the opening.** A real Fajr recording from a village mosque (CC BY 4.0, credited in the game) opens the story before sunrise, and is heard at dawn and dusk. It is never talked over.

Names I invented, easy to change: village শিমুলতলী, sister মিনু, rival সেলিম, tea seller কালাম ভাই, neighbour রহিম চাচা, cows লালি and ধলি, dog ভুলু.

## 3. Technology

| Choice | Why |
|---|---|
| Three.js + TypeScript + Vite | Runs in any modern browser, no install, no plugin. Godot or Unity web exports are far heavier to download |
| All art made in code | No licence questions, tiny download (about 2.8 MB in total), every asset matches |
| Web Audio synthesis, plus a few real clips | Birds, rain, crickets and flute are made in code; the azaan, cows and narrator are recordings in `src/audio` |
| Mission engine with no 3D code in it | Missions can be tested without a browser |

## 4. How the work is organised

- **Phase 1, done:** environment, 174 assets, village, day and weather, player, villagers, dialogue, mission engine, save, menus, touch controls.
- **Missions 1 to 27, done,** followed by the storyboard's closing scene. The village stays open afterwards.
- **From here:** play it, note what feels too hard, too easy or wrong in the wording, and polish from that list.

A mission is finished when: it can be completed start to end by keyboard and by touch; its storyboard dialogue is in, word for word; leaving halfway puts the world back; it saves; earlier missions still pass.

## 5. Mission roadmap

New system = what has to be built that later missions reuse.

| # | Mission | Core play | New system |
|---|---|---|---|
| 1 ✓ | গরু মাঠে নেওয়া | Wake-up scene, find rope, open gate, lead two cows, keep them off the vegetables | Leading animals on a rope, room scene, carried items |
| 2 ✓ | বাবাকে হাল চাষে সাহায্য | Bring water and gamcha, steer oxen row by row, pull weeds | Field rows that change as you work |
| 3 ✓ | নলকূপ থেকে পানি আনা | Pump in rhythm, carry without spilling | Rhythm and balance meters, breakfast scene |
| 4 ✓ | বন্ধুদের খোঁজে | Find three friends from hints | Friends who follow you |
| 5 ✓ | গ্রামের ফুটবল | Pick a team, short match, run from Rahim Chacha | Team AI, chase |
| 6 ✓ | গুলি খেলা | Aim, power, knock marbles out | Aim-and-shoot, collection |
| 7 ✓ | ঘুড়ি ওড়ানো | Gather, build, fly, cut Selim's kite | Kite and string physics |
| 8 ✓ | লুকোচুরি | Hide, stay out of sight | Line of sight |
| 9 ✓ | বড়শি দিয়ে মাছ ধরা | Bait, cast, wait, pull | Fishing, 6 fish |
| 10 ✓ | জাল দিয়ে মাছ ধরা | Spread and haul with friends | Group timing |
| 11 ✓ | হারানো ফুটবল | Reach with a pole, keep balance, splash | Swimming |
| 12 ✓ | নৌকা ভ্রমণ | Row the canal to a hidden spot | Boat steering |
| 13 ✓ | গরুর গাড়ি ঠেলা | Planks, then push together | Group push |
| 14 ✓ | বাজার করা | Shopping list and bargaining | Money, shops |
| 15 ✓ | চিঠি পৌঁছানো | Cycle through the village | Bicycle |
| 16 ✓ | চায়ের দোকান | Medicine, gossip, carrom | Carrom, reusing 6 |
| 17–20 ✓ | বর্ষার দিন | Chickens, paper boats, drainage, mango storm | Flooding, falling objects |
| 21–24 ✓ | স্কুলের দিন | Rush, notebook hunt, kabaddi and races, picnic | Timer, kabaddi |
| 25–27 ✓ | গ্রামের মেলা | Prepare, fair games, find Minu | Crowd, fair games, ending |

Good set to show people first: missions 1, 2, 3, 5 and 9, the vertical slice the storyboard recommends.

## 6. Outside the missions

- **Folk:** three women (ফুলবানু, জমিলা খালা, নতুন বউ) carry kolshis between their yard and the river morning and afternoon, in শাড়ি worn the old village way without a blouse. লালু বাউল sings by the banyan, the market and, at dusk, the river ghat. The bioscope man stands near the banyan by day.
- **Twelve secrets:** the women's gossip gives hints, the notebook's গোপন page keeps count, and finding all twelve brings fireflies at night. Text is in `src/content/secrets.ts`, behaviour in `src/content/folk.ts`.

## 7. Risks

- **Phones:** older ones may struggle. Graphics step down automatically, but this needs testing on real devices.
- **Dialogue:** the everyday lines I wrote should be read by a native speaker for your region's voice.
- **Voices:** a narrator (AI voice) speaks the opening, chapter cards and ending. The characters still talk in text; recorded voices would lift the emotional scenes.
