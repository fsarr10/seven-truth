export type GearCategory = 'son' | 'image' | 'lumiere' | 'sono';

export const GEAR_CATEGORY_LABELS: Record<'all' | GearCategory, string> = {
  all: 'Tout',
  son: 'Son',
  image: 'Image',
  lumiere: 'Lumière',
  sono: 'Sono',
};

export interface StripImageItem {
  id: string;
  label: string;
  photoUrl: string | null;
  photoAlt: string;
}

export interface MetricTileItem {
  id: string;
  label: string;
  value: number | null; // null renders "[À FOURNIR]" without fake counting
  suffix?: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  imageAlt: string;
  imagePlaceholderLabel: string;
}

export interface ProjectCardItem {
  id: string;
  number: string;
  variant: 'white' | 'red';
  title: string;
  summary: string;
  tags: string[];
  clientQuote: string | null;
  clientAuthor: string | null;
  imageUrl: string | null;
  imageAlt: string;
  imagePlaceholderLabel: string;
}

export interface TestimonialItem {
  id: string;
  quote: string;
  authorName: string;
  authorRole: string;
  rating: number;
  photoUrl: string | null;
}

export interface RentalEquipmentItem {
  id: string;
  name: string;
  category: GearCategory;
  specs: string;
  photoUrl: string | null;
  photoAlt: string;
  placeholderLabel: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export const SITE_META = {
  name: 'Seven Truth',
  techCredit: 'Seven Truth Digital',
  city: 'Thiès',
  country: 'Sénégal',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://seventruth.sn',
  addressDisplay: 'Thiès, Fahu, en face du Footsalle',
  phoneDisplay: '+221 76 589 31 28',
  whatsappValidated: true,
  whatsappE164: '221765893128',
  email: 'contact@seventruth.sn',
  hoursDisplay: 'Lundi au samedi, de 10h00 à 19h00 (fermé le dimanche)',
  socials: [
    {
      label: 'Facebook',
      href: 'https://www.facebook.com/SevenTruthEntertainment',
      handle: 'SevenTruthEntertainment',
    },
    {
      label: 'Instagram',
      href: 'https://www.instagram.com/seventruthentertainment',
      handle: '@seventruthentertainment',
    },
    {
      label: 'YouTube',
      href: 'https://www.youtube.com/@SevenTruthEntertainment',
      handle: '@SevenTruthEntertainment',
    },
  ],
};

export const NAV_LINKS = [
  { href: '#accueil', label: 'Accueil' },
  { href: '#services', label: 'Services' },
  { href: '#digital', label: 'Digital' },
  { href: '#projets', label: 'Projets' },
  { href: '#location', label: 'Location' },
  { href: '#contact', label: 'Contact' },
];

export const HERO_CONTENT = {
  badge: 'Seven Truth Entertainment · Actif depuis 2019 à Thiès',
  titleLine1: 'Son, image et',
  titleLine2: 'solutions digitales.',
  intro:
    'Entreprise culturelle, label musical et pôle tech (Seven Truth Digital) basé à Thiès (Fahu, en face du Footsalle). Production musicale, audiovisuelle, résidences d’artistes, sites web, applications mobiles et IA locale.',
  primaryCta: 'Discutons de votre projet',
  secondaryCta: 'Découvrir le pôle tech',
  mediaLabel: 'Seven Truth · Thiès, Fahu',
  mediaFallbackImage: '/images/room-plateau-podcast.webp',
  mediaFallbackAlt: 'Plateau vidéo et studio de production Seven Truth à Thiès',
};

export const ABOUT_CONTENT = {
  title: 'Un label culturel et un pôle digital actif depuis le 18 novembre 2019.',
  paragraph:
    'Fondé en novembre 2019 (anciennement à Sangalkam) et aujourd’hui installé à Thiès, Fahu en face du Footsalle, Seven Truth Entertainment réunit production musicale, réalisation audiovisuelle, résidences d’artistes et l’atelier Seven Truth Digital (sites web, applications mobiles, automatisation, API WhatsApp Business et IA locale).',
};

export const ABOUT_STRIP_IMAGES: StripImageItem[] = [
  {
    id: 'strip-plateau',
    label: 'Plateau TV et podcast',
    photoUrl: '/images/room-plateau-podcast.webp',
    photoAlt: 'Plateau TV et podcast Seven Truth à Thiès',
  },
  {
    id: 'strip-tournage',
    label: 'Salle de tournage et shooting',
    photoUrl: '/images/room-salle-shooting.webp',
    photoAlt: 'Salle de tournage et prise de vue Seven Truth',
  },
  {
    id: 'strip-materiel',
    label: 'Parc matériel cinéma et son',
    photoUrl: '/images/gear-cinema-pack.webp',
    photoAlt: 'Caméra cinéma et matériel audiovisuel Seven Truth',
  },
  {
    id: 'strip-studio-son',
    label: 'Régie et studio son',
    photoUrl: '/images/room-studio-son.webp',
    photoAlt: 'Studio son Seven Truth à Thiès',
  },
];

export const METRICS_TILES: MetricTileItem[] = [
  { id: 'projects', label: 'Actif depuis', value: 2019 },
  { id: 'experience', label: "Années d'activité", value: 7, suffix: '+' },
  { id: 'team', label: 'Équipe créative & tech', value: 7 },
  { id: 'shoots', label: 'Espaces de production', value: 3 },
];

export const SERVICES_DATA: ServiceItem[] = [
  {
    id: 'tournage-photo',
    number: '01',
    title: 'Tournage et photo',
    summary:
      'Captation vidéo multi-caméras en plateau ou en extérieur, clips musicaux, portraits et séances photo produits. Nos deux photographes vidéastes assurent le cadrage, la lumière et la direction de plateau.',
    imageUrl: '/images/room-salle-shooting.webp',
    imageAlt: 'Salle de tournage et prise de vue Seven Truth',
    imagePlaceholderLabel: '[Photo à fournir : Tournage et photo]',
  },
  {
    id: 'montage-postprod',
    number: '02',
    title: 'Montage et post-production',
    summary:
      'Montage narratif ou rythmé pour formats longs et courts, étalonnage des couleurs et mixage audio propre. Deux monteurs suivent chaque projet de l’import des rushs jusqu’à la livraison finale.',
    imageUrl: '/images/room-studio-son.webp',
    imageAlt: 'Poste de montage et régie audio Seven Truth',
    imagePlaceholderLabel: '[Photo à fournir : Montage et post-production]',
  },
  {
    id: 'creation-contenu',
    number: '03',
    title: 'Création de contenu (influence, podcast, sketches)',
    summary:
      'Écriture et production de podcasts filmés, sketches et campagnes vidéo pensés pour TikTok et YouTube. Nos créateurs maison accompagnent l’idée, le tournage sur plateau et la mise en ligne.',
    imageUrl: '/images/room-plateau-podcast.webp',
    imageAlt: 'Plateau podcast et création de contenu Seven Truth',
    imagePlaceholderLabel: '[Photo à fournir : Création de contenu]',
  },
  {
    id: 'infographie-identite',
    number: '04',
    title: 'Infographie et identité visuelle',
    summary:
      'Conception de pochettes musicales, affiches, miniatures et chartes graphiques cohérentes pour les artistes et entreprises. Chaque visuel est pensé pour rester lisible sur mobile comme en grand format.',
    imageUrl: '/images/gear-cinema-pack.webp',
    imageAlt: 'Identité visuelle et direction artistique Seven Truth',
    imagePlaceholderLabel: 'Identité visuelle Seven Truth',
  },
  {
    id: 'web-mobile-ia',
    number: '05',
    title: 'Sites web, applications mobiles et IA locale',
    summary:
      'Développement de sites vitrines, espaces clients, applications mobiles Android et iOS, automatisation des tâches, API WhatsApp Business et assistants IA locaux pour les équipes.',
    imageUrl: '/images/gear-cinema-pack.webp',
    imageAlt: 'Poste de production et développement Seven Truth Digital',
    imagePlaceholderLabel: '[Visuel pôle tech Seven Truth Digital]',
  },
];

export const PROJECTS_STACK: ProjectCardItem[] = [
  {
    id: 'projet-1',
    number: '01',
    variant: 'white',
    title: 'Sénégal Hit : résidence et incubation musicale',
    summary:
      'Programme de résidence artistique et d’incubation musicale lancé par Seven Truth Entertainment pour repérer, encadrer en studio et accompagner de jeunes talents venus des différentes régions du Sénégal.',
    tags: ['Label musical', 'Résidence', 'Studio son'],
    clientQuote: null,
    clientAuthor: null,
    imageUrl: '/images/room-studio-son.webp',
    imageAlt: 'Studio son Seven Truth pour les résidences musicales',
    imagePlaceholderLabel: 'Sénégal Hit · Studio Seven Truth',
  },
  {
    id: 'projet-2',
    number: '02',
    variant: 'red',
    title: 'Car Rapide Bi : web-série et fiction sénégalaise',
    summary:
      'Série web thématique produite par Seven Truth Entertainment, mettant en scène des situations du quotidien autour du car rapide traditionnel sénégalais avec écriture, tournage multi-caméras et montage interne.',
    tags: ['Web-série', 'Audiovisuel', 'Fiction'],
    clientQuote: null,
    clientAuthor: null,
    imageUrl: '/images/room-salle-shooting.webp',
    imageAlt: 'Tournage audiovisuel Seven Truth Entertainment',
    imagePlaceholderLabel: 'Car Rapide Bi · Production',
  },
  {
    id: 'projet-3',
    number: '03',
    variant: 'white',
    title: '7 Actu, Anti Stress & documentaires de terroir',
    summary:
      'Émissions d’actualité culturelle, talk-shows de société et reportages documentaires (dont Ndiakhirate, un village et des histoires) diffusés sur la chaîne officielle @SevenTruthEntertainment.',
    tags: ['Émissions TV/Web', 'Documentaire', 'YouTube'],
    clientQuote: null,
    clientAuthor: null,
    imageUrl: '/images/room-plateau-podcast.webp',
    imageAlt: 'Plateau TV et podcast Seven Truth Entertainment',
    imagePlaceholderLabel: 'Chaîne @SevenTruthEntertainment',
  },
];

// Only verified real client testimonials appear here. Empty by default so no fake testimonial is rendered.
export const REAL_TESTIMONIALS: TestimonialItem[] = [];

export const EQUIPMENT_CATALOG: RentalEquipmentItem[] = [
  {
    id: 'gear-cam-cinema',
    name: 'Caméra cinéma plein format 4K et poignée XLR',
    category: 'image',
    specs: 'Capteur plein format, double entrée XLR, batteries longue durée.',
    photoUrl: '/images/gear-cinema-pack.webp',
    photoAlt: 'Caméra cinéma plein format 4K disponible chez Seven Truth',
    placeholderLabel: '[Photo matériel à valider]',
  },
  {
    id: 'gear-mic-couple',
    name: 'Couple microphones électrostatiques studio',
    category: 'son',
    specs: 'Large membrane, suspension élastique, filtre anti-pop et câblage.',
    photoUrl: '/images/room-studio-son.webp',
    photoAlt: 'Microphones studio disponibles chez Seven Truth',
    placeholderLabel: '[Photo matériel à valider]',
  },
  {
    id: 'gear-light-led',
    name: 'Projecteur LED lumière du jour et diffuseur',
    category: 'lumiere',
    specs: 'Température 5600K stable, monture Bowens, pied renforcé.',
    photoUrl: '/images/room-salle-shooting.webp',
    photoAlt: 'Projecteur LED studio disponible chez Seven Truth',
    placeholderLabel: '[Photo matériel à valider]',
  },
  {
    id: 'gear-sono-pack',
    name: 'Système sono retour et façade événementiel',
    category: 'sono',
    specs: 'Enceintes actives, console compacte, pieds et câbles secteur.',
    photoUrl: '/images/room-plateau-podcast.webp',
    photoAlt: 'Système sono disponible chez Seven Truth',
    placeholderLabel: '[Photo matériel à valider]',
  },
];

export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: 'delais',
    question: 'Quels sont les délais de tournage et de livraison ?',
    answer:
      'Les délais dépendent du format demandé (prise de son, captation plateau, montage vidéo, identité visuelle ou développement web/mobile) et sont fixés clairement dès le premier échange.',
  },
  {
    id: 'deplacement',
    question: 'L’équipe se déplace-t-elle sur site hors de Thiès ?',
    answer:
      'Nos studios sont basés à Thiès (Fahu, en face du Footsalle) et nos équipes interviennent aussi sur site partout au Sénégal selon le matériel requis et le planning.',
  },
  {
    id: 'technicien',
    question: 'Peut-on louer le matériel avec ou sans technicien ?',
    answer:
      'Oui. Le matériel peut être loué seul après vérification d’identité et dépôt de caution, ou accompagné d’un technicien Seven Truth.',
  },
  {
    id: 'paiement',
    question: 'Quels moyens de paiement acceptez-vous ?',
    answer:
      'Nous acceptons les paiements par Wave, Orange Money et en espèces au studio, avec référence de transaction et reçu nominatif.',
  },
  {
    id: 'droits-image',
    question: 'Comment sont gérés les droits d’image et les fichiers sources ?',
    answer:
      'Les conditions d’utilisation, de diffusion et de remise des fichiers finaux ou des rushs sont définies ensemble avant le démarrage de chaque prestation.',
  },
];

export interface DigitalServiceItem {
  id: string;
  iconKey:
    | 'web'
    | 'mobile'
    | 'automation'
    | 'whatsapp'
    | 'hosting'
    | 'security'
    | 'ai';
  title: string;
  description: string;
}

export interface SenludoShowcase {
  name: string;
  title: string;
  websiteUrl: string;
  logoUrl: string;
  screenshotUrl: string;
  screenshotAlt: string;
  description: string;
  status: 'Disponible' | 'En préparation';
  appStoreUrl: string | null;
  googlePlayUrl: string | null;
}

export const DIGITAL_INTRO =
  'Conception de produits numériques fiables, outils sur mesure et infrastructures gérées pour les artistes, entreprises et équipes au Sénégal.';

export const DIGITAL_SERVICES_DATA: DigitalServiceItem[] = [
  {
    id: 'sites-vitrines',
    iconKey: 'web',
    title: 'Création de sites vitrines et d’espaces clients',
    description:
      'Interfaces rapides, lisibles sur mobile et reliées à vos outils internes de gestion.',
  },
  {
    id: 'applications-mobiles',
    iconKey: 'mobile',
    title: 'Applications mobiles',
    description:
      'Applications pensées pour Android et iOS, adaptées aux réseaux mobiles et à un usage quotidien.',
  },
  {
    id: 'automatisation',
    iconKey: 'automation',
    title: 'Automatisation des tâches',
    description:
      'Connexion de vos formulaires, factures, alertes et rapports pour supprimer les saisies répétitives.',
  },
  {
    id: 'whatsapp-business',
    iconKey: 'whatsapp',
    title: 'Messagerie professionnelle WhatsApp Business (API officielle)',
    description:
      'Échanges structurés et notifications clients via l’interface officielle WhatsApp Business.',
  },
  {
    id: 'hebergement-domaines',
    iconKey: 'hosting',
    title: 'Hébergement, noms de domaine et adresses e-mail professionnelles',
    description:
      'Mise en ligne stable, gestion DNS complète et messagerie nominative à votre nom de domaine.',
  },
  {
    id: 'maintenance-securite',
    iconKey: 'security',
    title: 'Maintenance et sécurité',
    description:
      'Surveillance continue, sauvegardes régulières, contrôle des accès et mises à jour de sécurité.',
  },
  {
    id: 'ia-locale',
    iconKey: 'ai',
    title: 'IA locale pour les équipes',
    description:
      'Assistants et traitements documentaires hébergés en environnement maîtrisé pour vos collaborateurs.',
  },
];

export const SENLUDO_SHOWCASE: SenludoShowcase = {
  name: 'Senludo',
  title: 'Senludo, notre application mobile',
  websiteUrl: 'https://www.senludo.com/',
  logoUrl: '/images/senludo-logo.svg',
  screenshotUrl: '/images/senludo-mobile.webp',
  screenshotAlt: 'Capture de l’interface mobile de l’application Senludo',
  description:
    'Ludo ouest-africain en ligne et hors ligne avec règles maison, clubs, tournois et sept autres jeux de plateau réunis dans une application pensée pour les téléphones Android et iOS.',
  status: 'En préparation',
  appStoreUrl: null, // [Lien App Store à fournir]
  googlePlayUrl: null, // [Lien Google Play à fournir]
};

export const PROJECT_TYPES = [
  'Tournage et photo',
  'Montage et post-production',
  'Création de contenu (podcast, sketch, influence)',
  'Infographie et identité visuelle',
  'Location de matériel',
  'Seven Truth Digital (site, app, automatisation)',
];
