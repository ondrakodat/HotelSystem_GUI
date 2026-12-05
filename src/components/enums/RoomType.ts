export enum RoomType {
    SINGLE_BED = "SINGLE_BED",
    DOUBLE_BED = "DOUBLE_BED",
    FAMILY = "FAMILY",
    APARTMA = "APARTMA"
}

export const roomTypeLabels = {
  [RoomType.SINGLE_BED]: 'Jednolůžkový pokoj',
  [RoomType.DOUBLE_BED]: 'Dvoulůžkový pokoj',
  [RoomType.FAMILY]: 'Rodinný pokoj',
  [RoomType.APARTMA]: 'Apartmá',
}
