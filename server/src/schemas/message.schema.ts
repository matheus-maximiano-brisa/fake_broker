import { z } from 'zod';

const numberOrString = z.union([z.number(), z.string()]);

const phoneLike = numberOrString.refine((value) => String(value).replace(/\D/g, '').length > 0, {
  message: 'Telefone sem digitos',
});

export const messageSchema = z
  .object({
    text: z.string().default(''),
    templateName: z.string().nullish(),
    templateParameters: z
      .array(z.object({ parameterName: z.string(), parameterValue: z.string() }))
      .nullish(),
    destination: z.object({ countryCode: numberOrString, phoneNumber: phoneLike }),
    contact: z.object({
      name: z.string().default(''),
      updateIfExists: z.boolean().optional(),
    }),
    // Aceitos sem validacao de negocio.
    invenioPrivateToken: z.unknown().optional(),
    channel: z.unknown().optional(),
    source: z.unknown().optional(),
  })
  .superRefine((data, ctx) => {
    const hasText = data.text.trim() !== '';
    const hasTemplate = data.templateName != null && data.templateName.trim() !== '';

    if (hasText && hasTemplate) {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: 'text e templateName sao mutuamente exclusivos',
      });
    } else if (!hasText && !hasTemplate) {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: 'Informe text ou templateName',
      });
    }
    if (hasTemplate && data.text !== '') {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: 'Com templateName, text deve ser ""',
      });
    }
    if (!hasTemplate && data.templateParameters != null) {
      ctx.addIssue({
        code: 'custom',
        path: ['templateParameters'],
        message: 'templateParameters so e permitido com templateName',
      });
    }
  });

export type MessageInput = z.infer<typeof messageSchema>;
