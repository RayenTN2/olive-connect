// Photographs of the public pages, from Wikimedia Commons. None of them shows this (fictional) cooperative,
// two are not even from Tunisia: the credit line in the landing page's footer names every author and licence.
const files = import.meta.glob('./assets/photos/*.webp', { eager: true, import: 'default' })
const COMMONS = 'https://commons.wikimedia.org/wiki/File:'

function photo(name, alt, author, licence, file) {
  const at = (width) => files[`./assets/photos/${name}-${width}.webp`]
  return { src: at(1920), srcSet: `${at(1280)} 1280w, ${at(1920)} 1920w`, alt, author, licence, page: COMMONS + file }
}

export const PHOTOS = {
  branch: photo('branch', 'Olives noires mûres sur une branche d’olivier', 'ABir27', 'CC BY-SA 4.0', '%D8%B2%D9%8A%D8%AA%D9%88%D9%86%D8%A9.JPG'),
  sorting: photo('sorting', 'Une agricultrice trie des olives dans un tamis', 'Mahdi azouzi', 'CC BY-SA 4.0', 'Old_woman_cleaning_olives.jpg'),
  harvest: photo('harvest', 'Cueilleurs sur une échelle dans une oliveraie, filets étendus au sol', 'Benmahjoub mohamed', 'CC BY-SA 4.0', 'Champs_d%27oliviers_jour_de_cueillette.jpg'),
  picking: photo('picking', 'Une main peigne un rameau d’olivier avec un petit râteau', 'Amel Belkhodja', 'CC BY-SA 4.0', 'La_cueillette%2C_azetta_n_uzemmur_2.jpg'),
  mill: photo('mill', 'Olives versées dans la trémie d’un moulin', 'Jebulon', 'CC0', 'Some_of_my_olives_ready_for_oil_at_the_mill._Drosia._Greece.jpg'),
  ripening: photo('ripening', 'Olives en train de mûrir, du vert au violet', 'Monaam Ben Fredj', 'CC BY-SA 4.0', 'Olives_branch.jpg'),
  nets: photo('nets', 'Filets de récolte étendus sous des oliviers', 'HalloulimedAmeur', 'CC BY-SA 4.0', 'Au_coeur_des_oliviers_1.jpg'),
  aerial: photo('aerial', 'Oliveraies vues du ciel', 'kallerna', 'CC BY-SA 4.0', 'Olive_orchards_C%C3%B3rdoba.jpg'),
  leafing: photo('leafing', 'Une agricultrice rassemble les olives tombées sur un filet', 'Amel Belkhodja', 'CC BY-SA 4.0', 'Effeuillage_et_lavage_3.jpg'),
  hands: photo('hands', 'Mains tenant des olives noires fraîchement cueillies', 'Karama Kolsi', 'CC BY-SA 4.0', 'Mains_d%27olives.jpg'),
  oil: photo('oil', 'Bouteille et coupelle d’huile d’olive', 'margenauer', 'CC0', 'Bottle_of_olive_oil.jpg'),
  tree: photo('tree', 'Olives qui mûrissent sur un olivier', 'Emna Mizouni', 'CC BY-SA 4.0', 'Olive_tree_01.jpg'),
}
