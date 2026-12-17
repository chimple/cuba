import type { TableTypes } from '../common/constants';

export interface CourseDetails {
  course: TableTypes<'course'>;
  grade?: TableTypes<'grade'> | null;
  curriculum?: TableTypes<'curriculum'> | null;
  displayName?: string;
}

const imageUrlCache: Record<string, string> = {};

export const truncateCourseName = (name: string) => {
  const parts = name.split(' ');
  return parts.length > 1 ? parts[1] : name;
};

export const getCourseDisplayName = (detail: CourseDetails) =>
  detail.displayName || detail.course.name;

export const getCachedCourseImageUrl = (course: TableTypes<'course'>) => {
  const key = course.id;
  if (imageUrlCache[key]) return imageUrlCache[key];
  const url = course.image || '';
  imageUrlCache[key] = url;
  return url;
};
