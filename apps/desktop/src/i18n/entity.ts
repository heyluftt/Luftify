export const entityDe = {
  "entity.playName": "{name} abspielen",
  "entity.album": "Album",
  "entity.artist": "Künstler",
  "entity.shuffle": "Zufällig abspielen",
  "entity.shuffleName": "{name} zufällig abspielen",
  "album.released": "Erschienen",
  "album.length": "Länge",
  "album.label": "Label",
  "album.moreBy": "Mehr von {name}",
  "album.more": "Weitere Alben",
  "entity.albumEmpty": "Für dieses Album wurden keine Titel geliefert.",
} as const;

export const entityEn: Record<keyof typeof entityDe, string> = {
  "entity.playName": "Play {name}",
  "entity.album": "Album",
  "entity.artist": "Artist",
  "entity.shuffle": "Shuffle",
  "entity.shuffleName": "Shuffle {name}",
  "album.released": "Released",
  "album.length": "Length",
  "album.label": "Label",
  "album.moreBy": "More by {name}",
  "album.more": "More albums",
  "entity.albumEmpty": "No tracks were delivered for this album.",
};
