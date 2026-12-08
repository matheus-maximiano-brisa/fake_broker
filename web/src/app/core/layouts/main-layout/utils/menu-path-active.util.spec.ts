import { describe, it, expect } from 'vitest';
import { isUrlActiveForMenuPath } from './menu-path-active.util';

describe('isUrlActiveForMenuPath', () => {
  describe('Home (empty path)', () => {
    it('should return true for root "/"', () => {
      expect(isUrlActiveForMenuPath('/', '')).toBe(true);
    });

    it('should return true for empty string ""', () => {
      expect(isUrlActiveForMenuPath('', '')).toBe(true);
    });

    it('should return false for other routes', () => {
      expect(isUrlActiveForMenuPath('/minha-mochila', '')).toBe(false);
    });

    it('should ignore query params on home', () => {
      expect(isUrlActiveForMenuPath('/?query=1', '')).toBe(true);
    });
  });

  describe('Features (filled path)', () => {
    const path = 'minha-mochila';

    it('should return true for exact match', () => {
      expect(isUrlActiveForMenuPath('/minha-mochila', path)).toBe(true);
    });

    it('should return true for child routes', () => {
      expect(isUrlActiveForMenuPath('/minha-mochila/detalhes', path)).toBe(true);
      expect(isUrlActiveForMenuPath('/minha-mochila/item/1', path)).toBe(true);
    });

    it('should return false for routes that only start with the same name but are not subroutes', () => {
      // Ex: /minha-mochila-nova should not activate the item 'minha-mochila'
      expect(isUrlActiveForMenuPath('/minha-mochila-nova', path)).toBe(false);
    });

    it('should return false for other completely different routes', () => {
      expect(isUrlActiveForMenuPath('/outra-feature', path)).toBe(false);
      expect(isUrlActiveForMenuPath('/', path)).toBe(false);
    });

    it('should ignore query params and fragments', () => {
      expect(isUrlActiveForMenuPath('/minha-mochila?tab=1', path)).toBe(true);
      expect(isUrlActiveForMenuPath('/minha-mochila#secao', path)).toBe(true);
      expect(isUrlActiveForMenuPath('/minha-mochila/filho?a=b#c', path)).toBe(true);
    });
  });
});
