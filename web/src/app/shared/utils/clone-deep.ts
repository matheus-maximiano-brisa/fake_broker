import _ from 'lodash';
export function cloneDeep<T>(value: T): T {
  return _.cloneDeep(value) as T;
}
