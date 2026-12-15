import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Share2,
  LogOut,
  Search,
  MoreVertical,
  Trash2,
  Pencil,
} from 'lucide-react';
import { AddBiltyModal } from './components/AddBiltyModal';
import { BiltyPreview } from './components/BiltyPreview';
import { FastScrollerLeft } from './components/FastScrollerLeft';
import { InAppBiltyPdfModal } from './components/InAppBiltyPdfModal';
import { LoginPage } from './components/LoginPage';
import { getInDateDay } from './components/SharePartyModal';
import { BiltyRecord, CompanyId } from './types';
import { DEFAULT_COMPANY_PROFILE, KTC_COMPANY_PROFILE } from './utils/storage';
import { generateBiltyPdfFile } from './utils/pdfExport';
import {
  saveBiltyToCloud,
  deleteBiltyFromCloud,
  subscribeToCloudBilties,
  subscribeToAuthState,
  logoutUser,
} from './firebase';

const STORAGE_KEY = 'krl_bilty_records_v2';
const ACTIVE_COMPANY_KEY = 'krl_active_company';

function formatDateDdMmYyyy(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
}

const SHORT_MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

function formatDateDdMmmYyyy(dateStr?: string): string {
  if (!dateStr) return '';
  const clean = dateStr.trim();
  const parts = clean.includes('-')
    ? clean.split('-')
    : clean.includes('/')
    ? clean.split('/')
    : [];
  if (parts.length === 3) {
    let yyyy = '';
    let mm = 0;
    let dd = '';
    if (parts[0].length === 4) {
      yyyy = parts[0];
      mm = parseInt(parts[1], 10);
      dd = parts[2].padStart(2, '0');
    } else if (parts[2].length === 4) {
      dd = parts[0].padStart(2, '0');
      mm = parseInt(parts[1], 10);
      yyyy = parts[2];
    }
    if (yyyy && mm >= 1 && mm <= 12 && dd) {
      return `${dd} ${SHORT_MONTHS[mm - 1]} ${yyyy}`;
    }
  }
  return clean.toUpperCase();
}

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('krl_is_logged_in') === 'true';
    } catch {
      return false;
    }
  });
  const [activeCompany, setActiveCompany] = useState<CompanyId>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_COMPANY_KEY);
      return saved === 'KTC' ? 'KTC' : 'KRL';
    } catch {
      return 'KRL';
    }
  });
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BiltyRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<BiltyRecord | null>(null);
  const [records, setRecords] = useState<BiltyRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return [];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [activeBiltyForPdf, setActiveBiltyForPdf] = useState<BiltyRecord | null>(null);
  const [readyPdfShare, setReadyPdfShare] = useState<{
    record: BiltyRecord;
    partyName: string;
    fromLocation: string;
    toLocation: string;
    file: File;
  } | null>(null);
  const [viewingPdfRecord, setViewingPdfRecord] = useState<BiltyRecord | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isMenuOpen) return;

    const closeMenu = () => setIsMenuOpen(false);
    const handleTouchMove = (e: TouchEvent) => {
      if (
        menuContainerRef.current &&
        e.target instanceof Node &&
        menuContainerRef.current.contains(e.target)
      ) {
        return;
      }
      setIsMenuOpen(false);
    };

    window.addEventListener('scroll', closeMenu, { capture: true, passive: true });
    window.addEventListener('wheel', closeMenu, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('wheel', closeMenu);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [isMenuOpen]);


  useEffect(() => {
    const unsubscribe = subscribeToAuthState((user) => {
      setIsLoggedIn(Boolean(user));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('krl_is_logged_in', isLoggedIn ? 'true' : 'false');
    } catch (e) {
      console.error(e);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_COMPANY_KEY, activeCompany);
    } catch (e) {
      console.error(e);
    }
  }, [activeCompany]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (e) {
      console.error(e);
    }
  }, [records]);

  const hasSearchHistoryRef = useRef(false);
  const searchQueryRef = useRef(searchQuery);

  useEffect(() => {
    searchQueryRef.current = searchQuery;
    if (searchQuery.length > 0 && !hasSearchHistoryRef.current) {
      window.history.pushState({ biltySearchActive: true }, '');
      hasSearchHistoryRef.current = true;
    } else if (searchQuery.length === 0 && hasSearchHistoryRef.current) {
      hasSearchHistoryRef.current = false;
      if (window.history.state?.biltySearchActive) {
        window.history.back();
      }
    }
  }, [searchQuery]);

  useEffect(() => {
    const handlePopState = () => {
      if (searchQueryRef.current.length > 0) {
        hasSearchHistoryRef.current = false;
        setSearchQuery('');
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const companyRecords = useMemo(() => {
    return records.filter((r) => (r.companyId || 'KRL') === activeCompany);
  }, [records, activeCompany]);

  const nextLrNumber = useMemo(() => {
    const defaultStart = activeCompany === 'KTC' ? '191' : '8097';
    if (companyRecords.length === 0) return defaultStart;
    const numericLrs = companyRecords
      .map((r) => parseInt(String(r.lrNo).replace(/\D/g, ''), 10))
      .filter((n) => !isNaN(n));
    if (numericLrs.length === 0) return defaultStart;
    return String(Math.max(...numericLrs) + 1);
  }, [companyRecords, activeCompany]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    if (!q) return companyRecords;
    return companyRecords.filter((r) => {
      const dd = r.inDate || r.date ? getInDateDay(r.inDate || r.date) : '';
      const fullDateStr = formatDateDdMmmYyyy(r.inDate || r.date);
      const lrStr = String(r.lrNo || '').toUpperCase();
      const partyStr = String(r.partyName || '').toUpperCase();
      const lrCompactDd = dd ? `${lrStr}-${dd}` : lrStr;
      const lrWithDd = dd ? `${lrStr} - ${dd}` : lrStr;
      const lrWithFullDate = fullDateStr ? `${lrStr} - ${fullDateStr}` : lrStr;
      const fullLabel = partyStr ? `${lrCompactDd} ${partyStr}` : lrCompactDd;
      return (
        lrStr.includes(q) ||
        lrCompactDd.includes(q) ||
        lrWithDd.includes(q) ||
        lrWithFullDate.includes(q) ||
        fullDateStr.includes(q) ||
        fullLabel.includes(q) ||
        String(r.vehicleNo || '').toUpperCase().includes(q) ||
        partyStr.includes(q) ||
        String(r.inDate || '').toUpperCase().includes(q)
      );
    });
  }, [companyRecords, searchQuery]);

  // Real-time Firestore authoritative sync when logged in (add, edit, and delete)
  useEffect(() => {
    if (!isLoggedIn) return;
    const unsubscribe = subscribeToCloudBilties(
      (cloudRecords) => {
        setRecords(cloudRecords);
      },
      (err) => {
        console.warn('Cloud bilties sync warning:', err);
      }
    );
    return () => {
      unsubscribe();
    };
  }, [isLoggedIn]);

  const markRecordAsShared = async (
    recordOrId: BiltyRecord | string,
    partyName?: string,
    fromLocation?: string,
    toLocation?: string
  ) => {
    const targetId = typeof recordOrId === 'string' ? recordOrId : recordOrId.id;
    const cleanParty = partyName ? partyName.trim().toUpperCase() : undefined;
    const hasFromUpdate = fromLocation !== undefined;
    const cleanFrom = hasFromUpdate
      ? fromLocation.trim().toUpperCase().slice(0, 128)
      : undefined;
    const hasToUpdate = toLocation !== undefined;
    const cleanTo = hasToUpdate
      ? toLocation.trim().toUpperCase().slice(0, 128)
      : undefined;
    const now = Date.now();

    const baseRecord =
      typeof recordOrId === 'object'
        ? recordOrId
        : records.find((r) => r.id === targetId);

    const updatedRecord: BiltyRecord | undefined = baseRecord
      ? {
          ...baseRecord,
          companyId: baseRecord.companyId || activeCompany,
          partyName: cleanParty || baseRecord.partyName,
          fromCity: hasFromUpdate ? cleanFrom || '' : baseRecord.fromCity,
          toCity: hasToUpdate ? cleanTo || '' : baseRecord.toCity,
          isShared: true,
          sharedAt: now,
          updatedAt: now,
        }
      : undefined;

    setRecords((prev) => {
      const next = prev.map((item) => {
        if (item.id === targetId) {
          return {
            ...item,
            companyId: item.companyId || activeCompany,
            partyName: cleanParty || item.partyName,
            fromCity: hasFromUpdate ? cleanFrom || '' : item.fromCity,
            toCity: hasToUpdate ? cleanTo || '' : item.toCity,
            isShared: true,
            sharedAt: now,
            updatedAt: now,
          };
        }
        return item;
      });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });

    if (updatedRecord) {
      try {
        await saveBiltyToCloud(updatedRecord);
      } catch (e) {
        console.error('Failed to sync shared status to cloud:', e);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch (e) {}
    setIsLoggedIn(false);
    localStorage.removeItem('krl_is_logged_in');
  };

  // Save new or edited bilty to Home
  const handleSaveBilty = async (savedRecord: BiltyRecord) => {
    const isExisting = records.some((r) => r.id === savedRecord.id);
    const recordForHome: BiltyRecord = isExisting
      ? {
          ...savedRecord,
          companyId: savedRecord.companyId || activeCompany,
        }
      : {
          ...savedRecord,
          companyId: activeCompany,
          isShared: false,
        };

    setRecords((prev) => {
      if (prev.some((r) => r.id === recordForHome.id)) {
        return prev.map((r) => (r.id === recordForHome.id ? recordForHome : r));
      }
      return [recordForHome, ...prev];
    });
    setEditingRecord(null);

    try {
      await saveBiltyToCloud(recordForHome);
    } catch (e) {
      console.error('Failed to save bilty to cloud:', e);
    }
  };

  // Delete bilty from Home and Cloud
  const handleDeleteBilty = async (recordId: string, companyId?: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== recordId));
    try {
      await deleteBiltyFromCloud(recordId, companyId || activeCompany);
    } catch (e) {
      console.error('Failed to delete bilty from cloud:', e);
    }
  };

  // Save (create or edit) bilty AND immediately generate & share PDF from the unified Add/Edit dialog
  const handleSaveAndShareBiltyPdf = async (
    savedRecord: BiltyRecord,
    pdfFileName: string
  ) => {
    if (sharingId) return;

    const now = Date.now();
    const cleanParty = String(savedRecord.partyName || '').trim().toUpperCase().slice(0, 256);
    const cleanFrom = String(savedRecord.fromCity || '').trim().toUpperCase().slice(0, 128);
    const cleanTo = String(savedRecord.toCity || '').trim().toUpperCase().slice(0, 128);

    const recordForHome: BiltyRecord = {
      ...savedRecord,
      companyId: savedRecord.companyId || activeCompany,
      partyName: cleanParty,
      fromCity: cleanFrom,
      toCity: cleanTo,
      isShared: true,
      sharedAt: now,
      updatedAt: now,
    };

    setSharingId(recordForHome.id);
    // Keep FROM and TO blank on the generated PDF document (Home-page-only fields)
    setActiveBiltyForPdf({ ...recordForHome, fromCity: '', toCity: '' });

    // Upsert record immediately in Home list + localStorage
    setRecords((prev) => {
      const next = prev.some((r) => r.id === recordForHome.id)
        ? prev.map((r) => (r.id === recordForHome.id ? recordForHome : r))
        : [recordForHome, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });

    // Persist to Cloud Firestore
    saveBiltyToCloud(recordForHome).catch((e) => {
      console.error('Failed to save bilty to cloud:', e);
    });

    const cleanBaseName = pdfFileName.replace(/\.pdf$/i, '').trim();
    const explicitFileName = `${cleanBaseName}.pdf`;

    // Wait for React to render the Bilty in the offscreen BiltyPreview
    await new Promise((r) => setTimeout(r, 120));

    const generatedFile = await generateBiltyPdfFile('bilty-export-clean-document', explicitFileName);

    setSharingId(null);
    setIsAddModalOpen(false);
    setEditingRecord(null);

    if (!generatedFile) {
      return;
    }

    // Explicitly wrap in File constructor with exact clean filename to prevent randomized blob names
    const pdfBlob = new Blob([generatedFile], { type: 'application/pdf' });
    const pdfFile = new File([pdfBlob], explicitFileName, {
      type: 'application/pdf',
      lastModified: Date.now(),
    });

    // 1. Download the PDF file FIRST on the device with explicit filename
    const downloadUrl = URL.createObjectURL(pdfBlob);
    const downloadLink = document.createElement('a');
    downloadLink.href = downloadUrl;
    downloadLink.setAttribute('download', explicitFileName);
    downloadLink.download = explicitFileName;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

    // 2. Then trigger Share (Native file share on mobile/supported browsers, or WhatsApp fallback)
    if (
      typeof navigator !== 'undefined' &&
      navigator.share &&
      navigator.canShare &&
      navigator.canShare({ files: [pdfFile] })
    ) {
      try {
        await navigator.share({
          files: [pdfFile],
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return;
        }
        // If browser blocked async share after download due to gesture timeout, show 1-tap instant share modal
        setReadyPdfShare({
          record: recordForHome,
          partyName: cleanParty,
          fromLocation: cleanFrom,
          toLocation: cleanTo,
          file: pdfFile,
        });
        return;
      }
    }

    // Fallback for browsers that don't support native file sharing: open WhatsApp after download
    const activeCompName =
      (recordForHome.companyId || activeCompany) === 'KTC'
        ? 'KRISHNA TRANSPORT COMPANY'
        : 'KRISHNA ROADLINES';
    const waText = encodeURIComponent(
      `*${activeCompName}*\n*LR NO:* ${recordForHome.lrNo}\n*PARTY:* ${cleanParty}\n*VEHICLE NO:* ${recordForHome.vehicleNo} (${recordForHome.vehicleSize})\n*IN-DATE:* ${formatDateDdMmYyyy(recordForHome.inDate)}`
    );
    window.location.href = `https://api.whatsapp.com/send?text=${waText}`;
  };

  // Instant synchronous share when user taps the ready PDF button
  const handleInstantShareReadyPdf = async () => {
    if (!readyPdfShare) return;
    const { record, partyName, fromLocation, toLocation, file } = readyPdfShare;
    try {
      if (navigator.share) {
        await navigator.share({
          files: [file],
        });
        markRecordAsShared(record.id, partyName, fromLocation, toLocation);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', file.name);
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        markRecordAsShared(record.id, partyName, fromLocation, toLocation);
      }
    } finally {
      setReadyPdfShare(null);
    }
  };



  const previewRecord = activeBiltyForPdf || companyRecords[0] || {
    id: 'blank',
    companyId: activeCompany,
    lrNo: '',
    date: '',
    inDate: '',
    fromCity: '',
    toCity: '',
    vehicleSize: '22 FEET',
    vehicleNo: '',
    consignorName: '',
    consignorGst: '',
    consignorAddress: '',
    consigneeName: '',
    consigneeGst: '',
    consigneeAddress: '',
    goodsDescription: '',
    quantity: '',
    sealNumber: '',
    netWeight: '',
    invoiceNo: '',
    invoiceValue: '',
    eWayBillNo: '',
    freight: 0,
    otherCharges: 0,
    total: 0,
    gstType: 'IGST',
    gstRate: 18,
    sgstAmount: 0,
    cgstAmount: 0,
    igstAmount: 0,
    grandTotal: 0,
    advance: 0,
    balance: 0,
    paymentMode: 'TO_BE_BILLED',
    createdAt: 0,
    updatedAt: 0,
  };

  const previewCompanyProfile =
    (previewRecord.companyId || activeCompany) === 'KTC'
      ? KTC_COMPANY_PROFILE
      : DEFAULT_COMPANY_PROFILE;

  if (!isLoggedIn) {
    return <LoginPage onLoginSuccess={() => setIsLoggedIn(true)} />;
  }

  const isKtc = activeCompany === 'KTC';

  return (
    <div
      style={{ fontFamily: "'Calibri', sans-serif" }}
      className="fixed inset-0 w-full h-full overflow-hidden overscroll-none bg-slate-50 flex flex-col"
      onClick={() => isMenuOpen && setIsMenuOpen(false)}
    >
      <div className="max-w-xl sm:max-w-3xl w-full mx-auto flex-1 min-h-0 flex flex-col px-2 sm:px-4 pt-2 sm:pt-3">
        {/* LOCKED HEADER: Company Title + Plus Button (Above 3-Dot) + Search Bar + Three-Dot Menu */}
        <div className="shrink-0 space-y-2 pb-2 px-[10px] sm:px-[12px] z-30 bg-slate-50 select-none touch-none">
          {/* Top Row: Company Title Indicator (Left) + Plus Icon Button (Right, directly above Three-Dot Menu & same w-12 h-12 size) */}
          <div className="flex items-center justify-between">
            <span
              style={{
                fontFamily: "'Bookman Old Style', serif",
                fontWeight: 700,
                WebkitTextStroke: '0.4px currentColor',
                transform: 'scaleY(1.22)',
                display: 'inline-block',
              }}
              className={`text-[30px] sm:text-[35px] leading-none font-bold uppercase tracking-wider ${
                isKtc ? 'text-red-700' : 'text-blue-900'
              }`}
            >
              {isKtc ? 'TRANSPORT' : 'ROADLINES'}
            </span>

            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setIsAddModalOpen(true);
              }}
              aria-label="Add Bilty"
              title="ADD BILTY"
              className={`w-12 h-12 rounded-xl border-[2px] active:scale-95 text-white shadow-2xs flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                isKtc
                  ? 'bg-[#991B1B] hover:bg-[#7F1D1D] border-red-950'
                  : 'bg-[#1E3A8A] hover:bg-[#172554] border-blue-950'
              }`}
            >
              <Plus className="w-6 h-6 stroke-[3.25]" />
            </button>
          </div>

          {/* Top Bar: Search Bar (Same height & border as Three-Dot Button, placeholder "SEARCH") + Right Side Three-Dot Menu */}
          <div className="flex items-center gap-[3px]">
            <div
              className={`flex-1 h-12 bg-white border-[2px] ${
                isKtc
                  ? 'border-red-900 focus-within:ring-red-900/15'
                  : 'border-blue-900 focus-within:ring-blue-900/15'
              } rounded-xl flex items-center px-3.5 gap-2.5 shadow-2xs focus-within:ring-2 transition-all`}
            >
              <Search
                className={`w-5 h-5 ${
                  isKtc ? 'text-red-900' : 'text-blue-900'
                } stroke-[2.75] shrink-0 pointer-events-none`}
              />
              <input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                name="krl_q_filter"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-autocomplete="none"
                data-form-type="other"
                data-lpignore="true"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value.toUpperCase())}
                placeholder="SEARCH"
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.35px currentColor',
                  transform: 'scaleY(1.22)',
                  transformOrigin: 'left center',
                }}
                className="w-full bg-transparent border-none text-[16px] font-black text-slate-950 placeholder:text-slate-500 outline-none uppercase tracking-wide appearance-none"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="w-8 h-8 rounded-full text-slate-950 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer shrink-0 flex items-center justify-center"
                  aria-label="Clear search"
                  title="Clear search"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[18px] h-[18px] text-slate-950"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <line
                      x1="5.5"
                      y1="5.5"
                      x2="18.5"
                      y2="18.5"
                      stroke="currentColor"
                      strokeWidth="4.8"
                      strokeLinecap="round"
                    />
                    <line
                      x1="18.5"
                      y1="5.5"
                      x2="5.5"
                      y2="18.5"
                      stroke="currentColor"
                      strokeWidth="4.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              )}
            </div>

            {/* Right Side Three-Dot Menu Button & Dropdown */}
            <div ref={menuContainerRef} className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-label="More options"
                className={`w-12 h-12 rounded-xl bg-white border-[2px] ${
                  isKtc ? 'border-red-900 text-red-950' : 'border-blue-900 text-blue-950'
                } flex items-center justify-center hover:bg-slate-100 active:scale-95 transition-all cursor-pointer shadow-2xs`}
              >
                <MoreVertical className="w-5 h-5 stroke-[2.75]" />
              </button>

              {isMenuOpen && (
                <div className="absolute right-0 mt-2 w-[116px] sm:w-[128px] h-[118px] bg-white border-[2px] border-slate-900 rounded-xl shadow-xl z-50 overflow-hidden flex flex-col">
                  {/* Company 1: ROADLINES */}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCompany('KRL');
                      setSearchQuery('');
                      setIsMenuOpen(false);
                    }}
                    style={{
                      fontFamily: "'Calibri', sans-serif",
                      fontWeight: 900,
                      WebkitTextStroke: '0.35px currentColor',
                    }}
                    className={`flex-1 w-full px-1.5 text-center text-[14px] font-black flex items-center justify-center transition-colors cursor-pointer uppercase tracking-wide border-b border-slate-200 whitespace-nowrap ${
                      activeCompany === 'KRL'
                        ? 'bg-[#DBEAFE] text-blue-950'
                        : 'text-slate-950 hover:bg-slate-100'
                    }`}
                  >
                    <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                      ROADLINES
                    </span>
                  </button>

                  {/* Company 2: TRANSPORT */}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCompany('KTC');
                      setSearchQuery('');
                      setIsMenuOpen(false);
                    }}
                    style={{
                      fontFamily: "'Calibri', sans-serif",
                      fontWeight: 900,
                      WebkitTextStroke: '0.35px currentColor',
                    }}
                    className={`flex-1 w-full px-1.5 text-center text-[14px] font-black flex items-center justify-center transition-colors cursor-pointer uppercase tracking-wide border-b border-slate-200 whitespace-nowrap ${
                      activeCompany === 'KTC'
                        ? 'bg-[#FEE2E2] text-red-950'
                        : 'text-slate-950 hover:bg-slate-100'
                    }`}
                  >
                    <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                      TRANSPORT
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      handleLogout();
                    }}
                    style={{
                      fontFamily: "'Calibri', sans-serif",
                      fontWeight: 900,
                      WebkitTextStroke: '0.35px currentColor',
                    }}
                    className="flex-1 w-full px-1.5 text-center text-[14px] font-black text-red-600 hover:bg-red-50 flex items-center justify-center gap-1.5 transition-colors cursor-pointer uppercase tracking-wide whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4 stroke-[2.75] shrink-0" />
                    <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                      LOGOUT
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FastScrollerLeft Wrapper for Bilty Cards List */}
        <FastScrollerLeft
          totalItems={filteredRecords.length}
          isKtc={isKtc}
          edge="left"
        >
          {filteredRecords.length === 0 ? (
              <div
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: isKtc ? '0.4px #7F1D1D' : '0.4px #1E3A8A',
                }}
                className={`w-full h-12 rounded-xl border-[2px] ${
                  isKtc
                    ? 'bg-red-50 border-red-900 text-red-900'
                    : 'bg-blue-50 border-blue-900 text-blue-900'
                } flex items-center justify-center px-4 text-center text-[18px] font-black tracking-wide shadow-2xs`}
              >
                <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }} className="truncate">
                  {searchQuery
                    ? 'YE DATA NAHI HAI'
                    : 'ABHI KOI BILTY NAHI HAI'}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredRecords.map((rec) => {
                  const formattedFullDate = formatDateDdMmmYyyy(rec.inDate || rec.date);
                  const fullVehicleNo = String(rec.vehicleNo || '').trim().toUpperCase();
                  const cleanFromCity = String(rec.fromCity || '').trim().toUpperCase();
                  const cleanToCity = String(rec.toCity || '').trim().toUpperCase();
                  return (
                    <div
                      key={rec.id}
                      className={`rounded-xl border-[2px] bg-white ${
                        isKtc ? 'border-red-900' : 'border-blue-900'
                      } px-2.5 pt-2.5 pb-1 shadow-2xs flex flex-col gap-0.5`}
                    >
                      {/* Top Row (Black): Left = DD MMM YYYY | Center = LR NO | Right = Full Vehicle No */}
                      <div className="w-full min-w-0 py-0.5 select-none grid grid-cols-[auto_1fr_auto] items-baseline gap-2">
                        <span
                          style={{
                            fontFamily: "'Calibri', sans-serif",
                            fontWeight: 900,
                            WebkitTextStroke: '0.4px #000000',
                            display: 'inline-block',
                            transform: 'scaleY(1.22)',
                            transformOrigin: 'left center',
                          }}
                          className="text-[18px] font-black tracking-normal leading-[1.35] whitespace-nowrap uppercase text-left text-black"
                        >
                          {formattedFullDate}
                        </span>

                        <span
                          style={{
                            fontFamily: "'Calibri', sans-serif",
                            fontWeight: 900,
                            WebkitTextStroke: '0.4px #000000',
                            display: 'inline-block',
                            transform: 'scaleY(1.22)',
                            transformOrigin: 'center center',
                          }}
                          className="text-[18px] font-black tracking-normal leading-[1.35] whitespace-nowrap uppercase text-center justify-self-center text-black"
                        >
                          {rec.lrNo}
                        </span>

                        <span
                          style={{
                            fontFamily: "'Calibri', sans-serif",
                            fontWeight: 900,
                            WebkitTextStroke: '0.4px #000000',
                            display: 'inline-block',
                            transform: 'scaleY(1.22)',
                            transformOrigin: 'right center',
                          }}
                          className="text-[18px] font-black tracking-normal leading-[1.35] whitespace-nowrap uppercase text-right justify-self-end text-black"
                        >
                          {fullVehicleNo}
                        </span>
                      </div>

                      {/* Second Row (Blue): Left = FROM | Center = TO (Opens In-App Preview) | Right = TO City */}
                      <div className="w-full min-w-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-h-[32px]">
                        {cleanFromCity ? (
                          <span
                            style={{
                              fontFamily: "'Calibri', sans-serif",
                              fontWeight: 900,
                              WebkitTextStroke: '0.4px currentColor',
                              display: 'block',
                              transform: 'scaleY(1.22)',
                              transformOrigin: 'left center',
                            }}
                            className="min-w-0 text-[18px] font-black tracking-wide leading-[1.3] uppercase truncate text-left select-none text-blue-700"
                          >
                            {cleanFromCity}
                          </span>
                        ) : (
                          <div
                            aria-label="FROM pending"
                            className={`w-full h-7 rounded-lg select-none ${
                              isKtc ? 'bg-green-500' : 'bg-red-300'
                            }`}
                          />
                        )}

                        <button
                          type="button"
                          onClick={() => setViewingPdfRecord(rec)}
                          aria-label="Open Bilty Preview"
                          title="PREVIEW BILTY"
                          style={{
                            fontFamily: "'Calibri', sans-serif",
                            fontWeight: 900,
                            WebkitTextStroke: '0.4px currentColor',
                          }}
                          className="justify-self-center px-2 h-8 rounded-lg bg-white hover:bg-blue-50 text-blue-700 active:scale-95 flex items-center justify-center transition-all cursor-pointer text-[18px] font-black tracking-wide leading-[1.3] uppercase select-none"
                        >
                          <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                            TO
                          </span>
                        </button>

                        {cleanToCity ? (
                          <span
                            style={{
                              fontFamily: "'Calibri', sans-serif",
                              fontWeight: 900,
                              WebkitTextStroke: '0.4px currentColor',
                              display: 'block',
                              transform: 'scaleY(1.22)',
                              transformOrigin: 'right center',
                            }}
                            className="min-w-0 text-[18px] font-black tracking-wide leading-[1.3] uppercase truncate text-right select-none text-blue-700"
                          >
                            {cleanToCity}
                          </span>
                        ) : (
                          <div
                            aria-label="TO pending"
                            className={`w-full h-7 rounded-lg select-none ${
                              isKtc ? 'bg-green-500' : 'bg-red-300'
                            }`}
                          />
                        )}
                      </div>

                      {/* Third Row (Light Teal): Left = Delete Button | Center = Party Name | Right = Edit Button */}
                      <div className="w-full min-w-0 grid grid-cols-[auto_1fr_auto] items-center gap-2">
                        {/* Delete Action Button (Left) */}
                        <button
                          type="button"
                          onClick={() => setDeletingRecord(rec)}
                          aria-label="Delete Bilty"
                          title="DELETE"
                          className="-ml-2 justify-self-start w-11 sm:w-12 h-9 rounded-lg bg-white hover:bg-teal-50 text-teal-500 active:scale-95 flex items-center justify-center transition-all cursor-pointer"
                        >
                          <Trash2 className="w-[22px] h-[22px]" strokeWidth={3.25} />
                        </button>

                        {/* Party Name (Center) */}
                        {String(rec.partyName || '').trim() ? (
                          <span
                            style={{
                              fontFamily: "'Calibri', sans-serif",
                              fontWeight: 900,
                              WebkitTextStroke: '0.4px currentColor',
                              display: 'block',
                              transform: 'scaleY(1.22)',
                              transformOrigin: 'center center',
                            }}
                            className="min-w-0 max-w-full text-[18px] font-black tracking-wide leading-[1.3] uppercase truncate text-center select-none text-teal-500"
                          >
                            {rec.partyName}
                          </span>
                        ) : (
                          <div
                            aria-label="Party Name pending"
                            className={`w-full h-7 rounded-lg select-none ${
                              isKtc ? 'bg-green-500' : 'bg-red-300'
                            }`}
                          />
                        )}

                        {/* Edit Action Button (Right) */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecord(rec);
                            setIsAddModalOpen(true);
                          }}
                          aria-label="Edit Bilty"
                          title="EDIT"
                          className="-mr-2 justify-self-end w-11 sm:w-12 h-9 rounded-lg bg-white hover:bg-teal-50 text-teal-500 active:scale-95 flex items-center justify-center transition-all cursor-pointer"
                        >
                          <Pencil className="w-6 h-6" strokeWidth={3.5} fill="#CCFBF1" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </FastScrollerLeft>
      </div>

      {/* Offscreen Clean Document for Exact PDF Generation */}
      <div
        id="bilty-export-clean-container"
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          width: '993px',
          backgroundColor: '#ffffff',
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -9999,
        }}
        aria-hidden="true"
      >
        <BiltyPreview
          bilty={{ ...previewRecord, fromCity: '', toCity: '' }}
          company={previewCompanyProfile}
          isPrintMode={true}
          isEditable={false}
          elementId="bilty-export-clean-document"
        />
      </div>

      {/* Delete Confirmation Modal */}
      {deletingRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setDeletingRecord(null)}
        >
          <div
            className="bg-white rounded-2xl p-5 w-full max-w-xs border-2 border-slate-950 shadow-2xl text-center space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.4px currentColor',
              }}
              className="text-[18px] font-black text-slate-950 tracking-wide uppercase"
            >
              <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                DELETE BILTY{' '}
                {deletingRecord.inDate || deletingRecord.date
                  ? `${deletingRecord.lrNo} - ${getInDateDay(
                      deletingRecord.inDate || deletingRecord.date
                    )}`
                  : deletingRecord.lrNo}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.35px currentColor',
                }}
                className={`w-full h-12 rounded-xl border-2 border-slate-950 text-slate-950 text-[16px] font-black transition-all cursor-pointer uppercase flex items-center justify-center tracking-wide ${
                  isKtc
                    ? 'bg-[#FEE2E2] hover:bg-[#FECACA]'
                    : 'bg-[#DBEAFE] hover:bg-[#BFDBFE]'
                }`}
              >
                <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                  CANCEL
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleDeleteBilty(deletingRecord.id, deletingRecord.companyId);
                  setDeletingRecord(null);
                }}
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.35px currentColor',
                }}
                className={`w-full h-12 rounded-xl border-2 border-slate-950 text-slate-950 text-[16px] font-black transition-all cursor-pointer uppercase flex items-center justify-center tracking-wide ${
                  isKtc
                    ? 'bg-[#FEE2E2] hover:bg-[#FECACA]'
                    : 'bg-[#DBEAFE] hover:bg-[#BFDBFE]'
                }`}
              >
                <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                  DELETE
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1-Tap Instant WhatsApp PDF Share Confirmation (if browser requires fresh tap after PDF generation) */}
      {readyPdfShare && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setReadyPdfShare(null)}
        >
          <div
            className="bg-white rounded-2xl p-4 w-full max-w-xs border border-slate-200 shadow-xl text-center space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.35px currentColor',
              }}
              className="text-[15px] font-black text-slate-950 tracking-wide"
            >
              <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                PDF READY: {readyPdfShare.file.name}
              </span>
            </div>
            <button
              type="button"
              onClick={handleInstantShareReadyPdf}
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.35px currentColor',
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#BBF7D0] hover:bg-[#86EFAC] border-2 border-slate-950 text-emerald-950 text-[15px] font-black shadow-sm cursor-pointer uppercase tracking-wide"
            >
              <Share2 className="w-4 h-4 stroke-[2.75]" />
              <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                WHATSAPP PAR PDF BHEJEIN
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Unified Add / Edit Bilty & Share PDF Dialog Box */}
      <AddBiltyModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingRecord(null);
        }}
        nextLrNumber={nextLrNumber}
        editingRecord={editingRecord}
        existingRecords={companyRecords}
        activeCompany={activeCompany}
        isSharing={Boolean(sharingId)}
        onSave={handleSaveBilty}
        onSaveAndSharePdf={handleSaveAndShareBiltyPdf}
      />

      {/* In-App Full Bilty PDF Viewer Modal (Triggered on clicking TO in Row 2 center) */}
      <InAppBiltyPdfModal
        record={viewingPdfRecord}
        activeCompany={activeCompany}
        onClose={() => setViewingPdfRecord(null)}
      />
    </div>
  );
}
