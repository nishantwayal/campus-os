import React, { useEffect, useState } from 'react';
import { Phone, Search, Users, GraduationCap } from 'lucide-react';
import { Badge, EmptyState, SurfaceCard } from '@/components/ui/MotionPrimitives';
import {
  fetchFacultyDirectory,
  fetchStudentRoster,
  type FacultyDirectoryEntry,
  type StudentRosterEntry,
} from '@/services/rosterService';

const DIVISIONS = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'];

export const FeDirectoryPanel: React.FC = () => {
  const [division, setDivision] = useState<string>('ALL');
  const [batch, setBatch] = useState<number>(0);
  const [search, setSearch] = useState<string>('');
  const [students, setStudents] = useState<StudentRosterEntry[]>([]);
  const [faculty, setFaculty] = useState<FacultyDirectoryEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchStudentRoster({
        division,
        batch: batch || undefined,
        search,
        limit: 150,
      }),
      fetchFacultyDirectory(division),
    ])
      .then(([rosterData, facultyData]) => {
        if (!active) return;
        setStudents(rosterData);
        setFaculty(facultyData);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [division, batch, search]);

  const leadership = faculty.filter((f) => !f.division);
  const classTeachers = faculty.filter((f) => f.division);

  return (
    <div className="space-y-6">
      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Users className="h-5 w-5 text-amber" />
            FE Leadership & Class Teachers (A.Y. 2026-27)
          </h2>
          <Badge tone="navy">{faculty.length} records</Badge>
        </div>

        {faculty.length === 0 && !loading ? (
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            No faculty records loaded yet. Sign in with Supabase connected to view the directory.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {leadership.map((leader) => (
              <div
                key={leader.id}
                className="rounded-xl border border-navy-100 bg-navy-50/50 p-3 dark:border-navy-700 dark:bg-navy-800/40"
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-amber">
                  {leader.role_title}
                </div>
                <div className="mt-1 font-medium">{leader.full_name}</div>
                {leader.contact_phone && (
                  <a
                    href={`tel:${leader.contact_phone}`}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-navy-500 hover:text-amber dark:text-campusSlate-300"
                  >
                    <Phone className="h-3 w-3" /> {leader.contact_phone}
                  </a>
                )}
              </div>
            ))}
            {classTeachers.map((teacher) => (
              <div
                key={teacher.id}
                className="rounded-xl border border-navy-100 p-3 dark:border-navy-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-navy-500 dark:text-campusSlate-300">
                    Div {teacher.division} {teacher.branch_group ? `• ${teacher.branch_group}` : ''}
                  </span>
                  <Badge tone="navy">Class Teacher</Badge>
                </div>
                <div className="mt-1 font-medium">{teacher.full_name}</div>
                {teacher.contact_phone && (
                  <a
                    href={`tel:${teacher.contact_phone}`}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-navy-500 hover:text-amber dark:text-campusSlate-300"
                  >
                    <Phone className="h-3 w-3" /> {teacher.contact_phone}
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <GraduationCap className="h-5 w-5 text-amber" />
            Official FE Student Roster
          </h2>
          <Badge tone="navy">
            {loading ? 'Loading...' : `${students.length}${students.length === 150 ? '+' : ''} shown`}
          </Badge>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, roll no. (FY26CEA01), or PRN..."
              className="w-full rounded-xl border border-navy-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-amber dark:border-navy-700 dark:bg-navy-900"
            />
          </div>
          <select
            value={division}
            onChange={(e) => setDivision(e.target.value)}
            className="rounded-xl border border-navy-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber dark:border-navy-700 dark:bg-navy-900"
            aria-label="Filter by division"
          >
            {DIVISIONS.map((div) => (
              <option key={div} value={div}>
                {div === 'ALL' ? 'All Divisions (A–P)' : `Division ${div}`}
              </option>
            ))}
          </select>
          <select
            value={batch}
            onChange={(e) => setBatch(Number(e.target.value))}
            className="rounded-xl border border-navy-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber dark:border-navy-700 dark:bg-navy-900"
            aria-label="Filter by batch"
          >
            <option value={0}>All Batches (1–3)</option>
            <option value={1}>Batch 1 (Roll 1–25)</option>
            <option value={2}>Batch 2 (Roll 26–50)</option>
            <option value={3}>Batch 3 (Roll 51+)</option>
          </select>
        </div>

        {students.length === 0 && !loading ? (
          <EmptyState
            icon={<GraduationCap className="h-6 w-6 text-amber" />}
            title="No matching students"
            description="Try clearing the search or selecting a different division/batch. Live roster requires Supabase connection."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-navy-100 text-xs uppercase tracking-wide text-navy-400 dark:border-navy-700">
                  <th className="py-2 pr-3">Roll No.</th>
                  <th className="py-2 pr-3">PRN</th>
                  <th className="py-2 pr-3">Student Name</th>
                  <th className="py-2 pr-3">Div</th>
                  <th className="py-2 pr-3">Batch</th>
                  <th className="py-2">Course</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100/70 dark:divide-navy-800">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-navy-50/40 dark:hover:bg-navy-800/30">
                    <td className="py-2 pr-3 font-mono text-xs font-medium">{student.roll_no}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-navy-500 dark:text-campusSlate-300">
                      {student.prn}
                    </td>
                    <td className="py-2 pr-3 font-medium">{student.full_name}</td>
                    <td className="py-2 pr-3">{student.division}</td>
                    <td className="py-2 pr-3">
                      <Badge tone="amber">Batch {student.batch}</Badge>
                    </td>
                    <td className="py-2 text-xs text-navy-500 dark:text-campusSlate-300">
                      {student.course_name}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
};
