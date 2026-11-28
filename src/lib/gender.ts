import type { Gender, Student } from '@/types'

export const GENDER_LABEL: Record<Gender, string> = { m: 'Male', f: 'Female' }

export const genderSplit = (list: Student[]) => ({
  m: list.filter(s => s.gender === 'm').length,
  f: list.filter(s => s.gender === 'f').length,
})

export const splitText = (list: Student[]) => {
  const g = genderSplit(list)
  return g.m + ' boys · ' + g.f + ' girls'
}
