const nameFiles = {
  "Ак Жол коляскасы": "product-24.jpeg",
  "Тун Төгүз коляскасы": "product-26.jpeg",
  "Ак Жол Премиум": "product-28.jpeg",
  "Жеткинчек коляскасы": "product-14.jpeg",
  "Ак Түн коляскасы": "product-01.jpeg",
  "Балдарга коляскасы": "product-18.jpeg",
  "Премиум Жол коляскасы": "product-29.jpeg",
  "Ак Жол велосипеди": "product-20.jpeg",
  "Тун Төгүз велосипеди": "product-20.jpeg",
  "Ак Түн велосипеди": "product-20.jpeg",
  "Балдарга велосипеди": "product-20.jpeg",
  "Премиум Жол велосипеди": "product-20.jpeg",
  "Шамал велоколяскасы": "product-23.jpeg",
  "Күн нуру велоколяскасы": "product-12.jpeg",
  "Жайлуу Манеж": "product-22.jpeg",
  "Кыял Манежи": "product-03.jpeg",
  "Бөбөк стульчиги": "product-19.jpeg",
  "Ынтымак стульчиги": "product-25.jpeg",
  "Бөбөккө жумшак отургуч": "product-27.jpeg",
  "Сейилге керектүү топтом": "product-17.jpeg",
};

const categoryFiles = {
  strollers: "product-24.jpeg",
  "kids-bicycles": "product-20.jpeg",
  tricycles: "product-23.jpeg",
  playpens: "product-22.jpeg",
  "high-chairs": "product-19.jpeg",
  other: "product-27.jpeg",
};

export function resolveProductImages(
  images = [],
  categorySlug = "",
  productName = "",
) {
  const nameFile = nameFiles[productName];
  if (nameFile) return [`/images/${nameFile}`];

  return (images || [])
    .map((path) => {
      if (!path) return "";
      if (/^\/images\/product-\d{2}\.jpeg$/.test(path)) return path;
      if (/^\/images\/products\/photo-\d{2}\.(webp|jpg|jpeg)$/.test(path)) {
        return categoryFiles[categorySlug]
          ? `/images/${categoryFiles[categorySlug]}`
          : "";
      }
      if (/^\/images\/products\/[^/]+\.svg$/.test(path)) {
        return categoryFiles[categorySlug]
          ? `/images/${categoryFiles[categorySlug]}`
          : "";
      }
      if (/^https?:\/\//.test(path) && !path.includes("/images/products/"))
        return path;
      return "";
    })
    .filter(Boolean);
}
