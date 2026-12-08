import { DatePipe } from '@angular/common';

export const formatDate = (date: string, pattern = 'dd/MM/yyyy'): string => {
  return new DatePipe('pt-BR').transform(date, pattern) || '';
};
