import type { Animal } from './geometry/animals';

// Only these short lines ship in the gallery script. Astro renders the full stories, reused for postcards.
export const teasers = {
  frog: 'Seventeen flies…',
  cat: 'The last roll…',
  pigeon: 'Half a döner…',
  rabbit: 'A whole bouquet…',
  seal: 'Fish overboard…',
  octopus: 'Eight dumplings…',
  elephant: 'One sneeze…',
  rat: 'I saved a slice…',
  boar: 'I woke up again…',
  fox: 'Two falafel…',
  raccoon: 'Blame the fox…',
  squab: 'A giant pretzel…',
  wide: 'They owe me…',
  panda: 'I shared a bun…',
  dog: 'I thought “fetch”…',
  shaggy: 'Eggs in my beard…',
  scruffy: 'Fries at sunrise…',
  pig: 'I sang one song…',
} satisfies Record<Animal, string>;

export const stories = {
  frog: {
    place: 'Oberbaumbrücke',
    meal: 'I sat under a streetlamp with my mouth open. Seventeen flies came to dinner.',
  },
  cat: {
    place: 'Simon-Dach-Straße',
    meal: 'I ate the last bread roll, tucked my paws in and took its place in the basket.',
  },
  pigeon: {
    place: 'Warschauer Straße',
    meal: 'His S-Bahn pulled in. He had to pick between the train and half a döner. Lucky me.',
  },
  rabbit: {
    place: 'Kollwitzplatz',
    meal: 'The market lady kept the carrots. I got a whole bouquet of carrot tops.',
  },
  seal: {
    place: 'Treptower Hafen',
    meal: 'One herring roll fell overboard. I caught it. The whole boat applauded.',
  },
  octopus: {
    place: 'Markthalle Neun',
    meal: 'Eight dumplings, one for each arm. I still had to fight myself for the last one.',
  },
  elephant: {
    place: 'Tempelhofer Feld',
    meal: 'One sneeze. A hundred peanuts. I spent all afternoon grazing on the runway.',
  },
  rat: {
    place: 'Boxhagener Platz',
    meal: 'I was saving that slice of pizza for later. Later was halfway across the square.',
  },
  boar: {
    place: 'Grunewald',
    meal: 'I fell asleep under an apple tree. Every time I woke up, breakfast was ready.',
  },
  fox: {
    place: 'Revaler Straße',
    meal: 'Two falafel from the bin behind the Späti. I put the lid back on. Manners.',
  },
  raccoon: {
    place: 'Görlitzer Park',
    meal: 'I ate the sausages, the potato salad and the garnish. The fox gets half the blame.',
  },
  squab: {
    place: 'Alexanderplatz',
    meal: 'After that giant pretzel I could only walk in figure eights.',
  },
  wide: {
    place: 'Weißer See',
    meal: 'I ate so many mosquitoes that the couple on the bench stayed for another hour.',
  },
  panda: {
    place: 'Landwehrkanal',
    meal: 'I shared a bamboo bun with my reflection. We both got the bigger half.',
  },
  dog: {
    place: 'Volkspark Friedrichshain',
    meal: 'I caught a sausage in midair. Apparently “fetch” has a second half.',
  },
  shaggy: {
    place: 'Maybachufer',
    meal: 'I had scrambled eggs at brunch. At four I found a second helping in my beard.',
  },
  scruffy: {
    place: 'RAW-Gelände',
    meal: 'Fries at sunrise. The guy at the counter said good morning. What day is it?',
  },
  pig: {
    place: 'Mauerpark',
    meal: 'I sang one song at karaoke. Someone gave me a jam doughnut to stop.',
  },
} satisfies Record<Animal, { place: string; meal: string }>;
