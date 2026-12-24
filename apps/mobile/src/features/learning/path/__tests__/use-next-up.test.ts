import { useNextUp } from '../use-next-up';

let mockCourses: Record<string, unknown>;
jest.mock('@/features/courses/courses-api', () => ({ useCourses: () => mockCourses }));
jest.mock('../path-api', () => ({
  usePrefs: () => ({ data: { activeCourseId: 'c1' } }),
  useCoursePath: () => ({
    data: { units: [{ lessons: [{ id: 'l1', progressStatus: 'IN_PROGRESS' }] }] },
  }),
}));

it('máy chủ hỏng nhưng máy còn dữ liệu: vẫn mời học tiếp', () => {
  mockCourses = { isSuccess: false, isError: true, data: { courses: [{ id: 'c1' }] } };
  expect(useNextUp()).toMatchObject({ ready: true, empty: false });
});

it('chưa có dữ liệu nào: chưa sẵn sàng', () => {
  mockCourses = { isSuccess: false, data: undefined };
  expect(useNextUp()).toMatchObject({ ready: false, empty: false });
});
