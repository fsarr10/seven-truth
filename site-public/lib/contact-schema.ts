import { z } from 'zod';

export const contactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Indiquez votre nom complet (2 caractères minimum).')
    .max(120),
  phone: z
    .string()
    .trim()
    .min(8, 'Indiquez un numéro de téléphone valide.')
    .max(30),
  projectType: z
    .string()
    .trim()
    .min(2, 'Choisissez un type de projet.')
    .max(120),
  message: z
    .string()
    .trim()
    .min(6, 'Décrivez brièvement votre besoin (6 caractères minimum).')
    .max(800),
  consent: z.literal(true, {
    errorMap: () => ({
      message:
        'Votre accord explicite est requis avant l’envoi de vos coordonnées.',
    }),
  }),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;
