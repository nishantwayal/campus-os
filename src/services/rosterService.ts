import { supabase } from '../lib/supabase';

export interface StudentRosterEntry {
  id: string;
  college_id: string;
  academic_year: string;
  year_level: string;
  division: string;
  branch_group: string;
  roll_no: string;
  roll_number: number;
  batch: 1 | 2 | 3;
  prn: string;
  full_name: string;
  course_name: string;
}

export interface FacultyDirectoryEntry {
  id: string;
  college_id: string;
  academic_year: string;
  year_level: string;
  role_title: string;
  division: string | null;
  branch_group: string | null;
  full_name: string;
  contact_phone: string | null;
}

export async function fetchStudentRoster(options?: {
  division?: string;
  batch?: number;
  search?: string;
  limit?: number;
}): Promise<StudentRosterEntry[]> {
  if (!supabase) return [];

  let query = supabase
    .from('student_roster')
    .select('id, college_id, academic_year, year_level, division, branch_group, roll_no, roll_number, batch, prn, full_name, course_name')
    .eq('college_id', 'col_nmiet')
    .eq('academic_year', '2026-27')
    .eq('year_level', 'FE')
    .order('division', { ascending: true })
    .order('roll_number', { ascending: true });

  if (options?.division && options.division !== 'ALL') {
    query = query.eq('division', options.division);
  }
  if (options?.batch && [1, 2, 3].includes(options.batch)) {
    query = query.eq('batch', options.batch);
  }
  if (options?.search && options.search.trim()) {
    const q = options.search.trim().replace(/[%,]/g, '');
    query = query.or(`full_name.ilike.%${q}%,roll_no.ilike.%${q}%,prn.ilike.%${q}%`);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Failed to fetch student roster:', error.message);
    return [];
  }
  return (data ?? []) as StudentRosterEntry[];
}

export async function fetchFacultyDirectory(division?: string): Promise<FacultyDirectoryEntry[]> {
  if (!supabase) return [];

  let query = supabase
    .from('faculty_directory')
    .select('id, college_id, academic_year, year_level, role_title, division, branch_group, full_name, contact_phone')
    .eq('college_id', 'col_nmiet')
    .eq('academic_year', '2026-27')
    .eq('year_level', 'FE')
    .order('division', { ascending: true, nullsFirst: true });

  if (division && division !== 'ALL') {
    query = query.or(`division.eq.${division},division.is.null`);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Failed to fetch faculty directory:', error.message);
    return [];
  }
  return (data ?? []) as FacultyDirectoryEntry[];
}
