import React, { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { LogOut, Moon, Sun } from 'lucide-react';
import { db } from '../../lib/firebase';
import { listSchoolCollection } from '../../lib/firestoreApi';
import {
  AssignmentSubmission,
  AssignmentTask,
  IncidentRecord,
  InstitutionalDoc,
  SocialPost,
  StudentRequestItem,
  VirtualMaterial,
} from '../../types/expansion';
import {
  Announcement,
  AttendanceRecord,
  GradeEntry,
  School,
  SchoolClass,
  SchoolEvent,
  SchoolInvoice,
  Student,
  Subject,
  UserProfile,
} from '../../types/pear';
import { PortalView } from './PortalView';

interface DedicatedPortalShellProps {
  school: School;
  profile: UserProfile;
  darkMode: boolean;
  onToggleDark: () => void;
  onSignOut: () => void;
}

export const DedicatedPortalShell: React.FC<DedicatedPortalShellProps> = ({
  school,
  profile,
  darkMode,
  onToggleDark,
  onSignOut,
}) => {
  const isGuardian = profile.role === 'guardian';
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<GradeEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [invoices, setInvoices] = useState<SchoolInvoice[]>([]);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialPost[]>([]);
  const [materials, setMaterials] = useState<VirtualMaterial[]>([]);
  const [assignments, setAssignments] = useState<AssignmentTask[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [institutionalDocs, setInstitutionalDocs] = useState<InstitutionalDoc[]>([]);
  const [studentRequests, setStudentRequests] = useState<StudentRequestItem[]>([]);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      const linkedIds = (profile.linkedStudentIds || []).slice(0, 10);

      // Load linked student documents directly via authorized GET
      const studentDocs = await Promise.all(
        linkedIds.map(async (sid) => {
          try {
            const snap = await getDoc(doc(db, 'schools', school.id, 'students', sid));
            if (snap.exists()) {
              return { id: snap.id, ...(snap.data() as Record<string, unknown>) } as Student;
            }
          } catch {
            // ignore inaccessible id
          }
          return null;
        })
      );
      setStudents(studentDocs.filter((x): x is Student => Boolean(x)));

      // Helper for studentId-filtered collections allowed by Firestore rules
      const listByStudents = async <T extends { id: string }>(sub: string, max = 100): Promise<T[]> => {
        if (linkedIds.length === 0) return [];
        try {
          const q = query(
            collection(db, 'schools', school.id, sub),
            where('studentId', 'in', linkedIds),
            limit(max)
          );
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) } as T));
        } catch {
          return [];
        }
      };

      const safeSchoolList = <T extends { id: string }>(sub: string, max = 60) =>
        listSchoolCollection<T>(school.id, sub, max).catch(() => [] as T[]);

      const [cl, sb, ev, an, vm, asg, soc, idoc, gr, at, inc, subms, srq, inv] = await Promise.all([
        safeSchoolList<SchoolClass>('classes'),
        safeSchoolList<Subject>('subjects'),
        safeSchoolList<SchoolEvent>('events'),
        safeSchoolList<Announcement>('announcements'),
        safeSchoolList<VirtualMaterial>('virtual_materials'),
        safeSchoolList<AssignmentTask>('assignments'),
        safeSchoolList<SocialPost>('social_posts'),
        safeSchoolList<InstitutionalDoc>('institutional_docs'),
        listByStudents<GradeEntry>('grades', 150),
        listByStudents<AttendanceRecord>('attendance', 150),
        listByStudents<IncidentRecord>('incidents', 80),
        listByStudents<AssignmentSubmission>('submissions', 80),
        listByStudents<StudentRequestItem>('student_requests', 80),
        isGuardian ? listByStudents<SchoolInvoice>('invoices', 80) : Promise.resolve([] as SchoolInvoice[]),
      ]);

      setClasses(cl);
      setSubjects(sb);
      setEvents(ev);
      setAnnouncements(an);
      setMaterials(vm);
      setAssignments(asg);
      setSocialPosts(soc);
      setInstitutionalDocs(idoc);
      setGrades(gr);
      setAttendance(at);
      setIncidents(inc);
      setSubmissions(subms);
      setStudentRequests(srq);
      setInvoices(inv);
    } catch {
      showToast('Não foi possível carregar os dados do portal.', 'err');
    } finally {
      setLoading(false);
    }
  }, [school.id, profile.linkedStudentIds, isGuardian, showToast]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header
        className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between text-white border-b border-white/10"
        style={{ backgroundColor: school.primaryColor || '#0B1F3A' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {school.logoUrl ? (
            <img
              src={school.logoUrl}
              alt={school.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
            />
          ) : null}
          <div className="min-w-0">
            <p className="text-sm font-bold truncate">{school.name}</p>
            <p className="text-[11px] text-blue-200 truncate">
              {isGuardian ? 'Portal do Responsável' : 'Portal do Aluno'} · {profile.displayName}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleDark}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Alternar tema"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {toast ? (
          <div
            className={`mb-5 px-4 py-3 rounded-lg text-xs font-medium border ${
              toast.type === 'err'
                ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {toast.text}
          </div>
        ) : null}

        {loading ? (
          <div className="py-20 text-center text-sm text-slate-500">Carregando seu portal...</div>
        ) : (
          <PortalView
            school={school}
            profile={profile}
            students={students}
            staff={[]}
            classes={classes}
            subjects={subjects}
            grades={grades}
            attendance={attendance}
            events={events}
            announcements={announcements}
            invoices={invoices}
            wallets={[]}
            incidents={incidents}
            socialPosts={socialPosts}
            materials={materials}
            assignments={assignments}
            submissions={submissions}
            institutionalDocs={institutionalDocs}
            studentRequests={studentRequests}
            isGuardian={isGuardian}
            onRefresh={loadPortalData}
            onToast={showToast}
          />
        )}
      </main>
    </div>
  );
};
