import { route } from './journey';

it('covers distance along bends and clamps the headings at the route ends', () => {
  const path = route([0, 0, 3, 0, 3, 4]);
  expect(path.length).toBe(7);
  expect(path.at(-6)).toEqual([0, 0]);
  expect(path.at(4)).toEqual([3, 1]);
  expect(path.at(8)).toEqual([3, 4]);
});
