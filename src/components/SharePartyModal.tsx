import React, { useState, useEffect, useMemo } from 'react';
import { BiltyRecord, CompanyId } from '../types';
import { Loader2, Share2 } from 'lucide-react';

interface SharePartyModalProps {
  record: BiltyRecord | null;
  recentParties?: string[];
  isSharing: boolean;
  activeCompany?: CompanyId;
  onClose: () => void;
  onSavePdf: (
    record: BiltyRecord,
    partyName: string,
    fromLocation: string,
    toLocation: string
  ) => void;
  onConfirmShare: (
    record: BiltyRecord,
    partyName: string,
    fileName: string,
    fromLocation: string,
    toLocation: string
  ) => void;
}

export function getInDateDay(dateStr?: string): string {
  if (dateStr) {
    const clean = dateStr.trim();
    if (clean.includes('-')) {
      const parts = clean.split('-');
      if (parts.length === 3) {
        if (parts[0].length === 4 && parts[2]) {
          return parts[2].padStart(2, '0');
        }
        if (parts[2].length === 4 && parts[0]) {
          return parts[0].padStart(2, '0');
        }
      }
    }
    if (clean.includes('/')) {
      const parts = clean.split('/');
      if (parts.length === 3) {
        if (parts[0].length === 4 && parts[2]) {
          return parts[2].padStart(2, '0');
        }
        if (parts[2].length === 4 && parts[0]) {
          return parts[0].padStart(2, '0');
        }
      }
    }
  }
  return String(new Date().getDate()).padStart(2, '0');
}

export const SharePartyModal: React.FC<SharePartyModalProps> = ({
  record,
  isSharing,
  activeCompany,
  onClose,
  onSavePdf,
  onConfirmShare,
}) => {
  const [partyName, setPartyName] = useState('');
  const [fromLocation, setFromLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isFromFocused, setIsFromFocused] = useState(false);
  const [isToFocused, setIsToFocused] = useState(false);

  useEffect(() => {
    if (record) {
      setPartyName((record.partyName || record.consigneeName || '').toUpperCase());
      setFromLocation((record.fromCity || '').toUpperCase());
      setToLocation((record.toCity || '').toUpperCase());
    } else {
      setPartyName('');
      setFromLocation('');
      setToLocation('');
    }
  }, [record]);

  const dd = useMemo(
    () => (record ? getInDateDay(record.inDate || record.date) : ''),
    [record]
  );

  const fieldUid = useMemo(
    () => `krl_entry_${Math.random().toString(36).slice(2, 10)}`,
    [record]
  );

  const fromFieldUid = useMemo(
    () => `krl_from_${Math.random().toString(36).slice(2, 10)}`,
    [record]
  );

  const toFieldUid = useMemo(
    () => `krl_to_${Math.random().toString(36).slice(2, 10)}`,
    [record]
  );

  if (!record) return null;

  const cleanParty = partyName.trim().toUpperCase();
  const cleanFrom = fromLocation.trim().toUpperCase().slice(0, 128);
  const cleanTo = toLocation.trim().toUpperCase().slice(0, 128);
  const lrPart = (record.lrNo || 'LR').trim().toUpperCase();
  const isFloating = isFocused || partyName.length > 0;
  const isFromFloating = isFromFocused || fromLocation.length > 0;
  const isToFloating = isToFocused || toLocation.length > 0;

  const isKtc = (record?.companyId || activeCompany) === 'KTC';
  const boxFill = isKtc ? '#FEE2E2' : '#DBEAFE';

  const handleTriggerShare = () => {
    if (!cleanParty || isSharing) return;
    const finalBaseName = `${lrPart} - ${dd} ${cleanParty}`;
    onConfirmShare(record, cleanParty, finalBaseName, cleanFrom, cleanTo);
  };

  const handleTriggerSavePdf = () => {
    if (!cleanParty) return;
    onSavePdf(record, cleanParty, cleanFrom, cleanTo);
  };

  return (
    <div
      style={{ fontFamily: "'Calibri', sans-serif" }}
      className="fixed inset-0 z-50 flex items-start pt-14 sm:items-center sm:pt-3 justify-center p-3 bg-slate-900/50 backdrop-blur-xs"
      onClick={() => !isSharing && onClose()}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-md border-2 border-slate-950 shadow-2xl overflow-hidden p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Row 1: 3-Column Inputs (FROM | KISKO DI | TO) */}
        <div className="grid grid-cols-3 gap-2.5">
          {/* 1. FROM (Home-Only Location Input Box) */}
          <div className="relative pt-1">
            <fieldset
              style={{ backgroundColor: boxFill }}
              className={`relative w-full h-16 m-0 p-0 border-[2.5px] border-slate-950 rounded-[12px] transition-all ${
                isFromFocused ? 'ring-2 ring-slate-900/20' : ''
              }`}
            >
              <legend
                align="center"
                className={`mx-auto h-0 text-[11px] sm:text-[12px] font-black uppercase tracking-wide select-none overflow-hidden transition-all duration-150 ${
                  isFromFloating ? 'px-1.5 max-w-full' : 'px-0 max-w-0'
                }`}
              >
                <span className="opacity-0">FROM</span>
              </legend>

              <input
                id={fromFieldUid}
                name={fromFieldUid}
                type="search"
                inputMode="search"
                enterKeyHint="next"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-autocomplete="none"
                data-form-type="other"
                data-lpignore="true"
                autoFocus
                disabled={isSharing}
                maxLength={128}
                value={fromLocation}
                onFocus={() => setIsFromFocused(true)}
                onBlur={() => setIsFromFocused(false)}
                onChange={(e) => setFromLocation(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (cleanParty) handleTriggerSavePdf();
                  }
                }}
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.4px currentColor',
                  textAlign: 'center',
                  transform: 'scaleY(1.22)',
                  transformOrigin: 'center',
                }}
                className="w-full h-full bg-transparent border-none px-2 text-[15px] sm:text-[16px] font-black text-slate-950 uppercase tracking-wide outline-none appearance-none text-center"
              />
            </fieldset>

            <label
              htmlFor={fromFieldUid}
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.35px currentColor',
                transform: isFromFloating
                  ? 'translate(-50%, -50%) scaleY(1.25)'
                  : 'translate(-50%, -50%) scaleY(1.22)',
                transformOrigin: 'center center',
              }}
              className={`pointer-events-none absolute left-1/2 font-black uppercase tracking-wide text-center whitespace-nowrap transition-all duration-150 ${
                isFromFloating
                  ? 'top-1 text-[11px] sm:text-[12px] leading-none text-slate-950'
                  : 'top-1/2 text-[13px] sm:text-[15px] leading-none text-slate-900'
              }`}
            >
              FROM
            </label>
          </div>

          {/* 2. KISKO DI (Party Name Input Box) */}
          <div className="relative pt-1">
            <fieldset
              style={{ backgroundColor: boxFill }}
              className={`relative w-full h-16 m-0 p-0 border-[2.5px] border-slate-950 rounded-[12px] transition-all ${
                isFocused ? 'ring-2 ring-slate-900/20' : ''
              }`}
            >
              <legend
                align="center"
                className={`mx-auto h-0 text-[11px] sm:text-[12px] font-black uppercase tracking-wide select-none overflow-hidden transition-all duration-150 ${
                  isFloating ? 'px-1.5 max-w-full' : 'px-0 max-w-0'
                }`}
              >
                <span className="opacity-0">KISKO DI</span>
              </legend>

              <input
                id={fieldUid}
                name={fieldUid}
                type="search"
                inputMode="search"
                enterKeyHint="next"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-autocomplete="none"
                data-form-type="other"
                data-lpignore="true"
                disabled={isSharing}
                maxLength={256}
                value={partyName}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onChange={(e) => setPartyName(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (cleanParty) handleTriggerSavePdf();
                  }
                }}
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.4px currentColor',
                  textAlign: 'center',
                  transform: 'scaleY(1.22)',
                  transformOrigin: 'center',
                }}
                className="w-full h-full bg-transparent border-none px-2 text-[15px] sm:text-[16px] font-black text-slate-950 uppercase tracking-wide outline-none appearance-none text-center"
              />
            </fieldset>

            <label
              htmlFor={fieldUid}
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.35px currentColor',
                transform: isFloating
                  ? 'translate(-50%, -50%) scaleY(1.25)'
                  : 'translate(-50%, -50%) scaleY(1.22)',
                transformOrigin: 'center center',
              }}
              className={`pointer-events-none absolute left-1/2 font-black uppercase tracking-wide text-center whitespace-nowrap transition-all duration-150 ${
                isFloating
                  ? 'top-1 text-[11px] sm:text-[12px] leading-none text-slate-950'
                  : 'top-1/2 text-[13px] sm:text-[15px] leading-none text-slate-900'
              }`}
            >
              KISKO DI
            </label>
          </div>

          {/* 3. TO (Home-Only Destination Input Box) */}
          <div className="relative pt-1">
            <fieldset
              style={{ backgroundColor: boxFill }}
              className={`relative w-full h-16 m-0 p-0 border-[2.5px] border-slate-950 rounded-[12px] transition-all ${
                isToFocused ? 'ring-2 ring-slate-900/20' : ''
              }`}
            >
              <legend
                align="center"
                className={`mx-auto h-0 text-[11px] sm:text-[12px] font-black uppercase tracking-wide select-none overflow-hidden transition-all duration-150 ${
                  isToFloating ? 'px-1.5 max-w-full' : 'px-0 max-w-0'
                }`}
              >
                <span className="opacity-0">TO</span>
              </legend>

              <input
                id={toFieldUid}
                name={toFieldUid}
                type="search"
                inputMode="search"
                enterKeyHint="done"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-autocomplete="none"
                data-form-type="other"
                data-lpignore="true"
                disabled={isSharing}
                maxLength={128}
                value={toLocation}
                onFocus={() => setIsToFocused(true)}
                onBlur={() => setIsToFocused(false)}
                onChange={(e) => setToLocation(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (cleanParty) handleTriggerSavePdf();
                  }
                }}
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.4px currentColor',
                  textAlign: 'center',
                  transform: 'scaleY(1.22)',
                  transformOrigin: 'center',
                }}
                className="w-full h-full bg-transparent border-none px-2 text-[15px] sm:text-[16px] font-black text-slate-950 uppercase tracking-wide outline-none appearance-none text-center"
              />
            </fieldset>

            <label
              htmlFor={toFieldUid}
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.35px currentColor',
                transform: isToFloating
                  ? 'translate(-50%, -50%) scaleY(1.25)'
                  : 'translate(-50%, -50%) scaleY(1.22)',
                transformOrigin: 'center center',
              }}
              className={`pointer-events-none absolute left-1/2 font-black uppercase tracking-wide text-center whitespace-nowrap transition-all duration-150 ${
                isToFloating
                  ? 'top-1 text-[11px] sm:text-[12px] leading-none text-slate-950'
                  : 'top-1/2 text-[13px] sm:text-[15px] leading-none text-slate-900'
              }`}
            >
              TO
            </label>
          </div>
        </div>

        {/* Row 2: Compact 3-Column Action Row (CANCEL, SAVE PDF, SHARE PDF) */}
        <div className="grid grid-cols-3 gap-2.5">
          {/* 1. CANCEL Button */}
          <button
            type="button"
            disabled={isSharing}
            onClick={onClose}
            style={{
              fontFamily: "'Calibri', sans-serif",
              fontWeight: 900,
              WebkitTextStroke: '0.4px currentColor',
            }}
            className="w-full h-14 sm:h-16 rounded-[12px] border-[2.5px] border-slate-950 disabled:opacity-50 text-slate-950 text-[14px] sm:text-[15px] font-black shadow-xs transition-all cursor-pointer uppercase flex items-center justify-center tracking-wide whitespace-nowrap bg-[#BBF7D0] hover:bg-[#86EFAC]"
          >
            <span style={{ display: 'inline-block', transform: 'scaleY(1.25)' }}>
              CANCEL
            </span>
          </button>

          {/* 2. SAVE PDF Button */}
          <button
            type="button"
            disabled={!cleanParty || isSharing}
            onClick={handleTriggerSavePdf}
            style={{
              fontFamily: "'Calibri', sans-serif",
              fontWeight: 900,
              WebkitTextStroke: '0.4px currentColor',
            }}
            className={`w-full h-14 sm:h-16 rounded-[12px] border-[2.5px] border-slate-950 text-slate-950 text-[14px] sm:text-[15px] font-black shadow-xs transition-all uppercase flex items-center justify-center tracking-wide whitespace-nowrap ${
              cleanParty && !isSharing
                ? 'bg-[#BBF7D0] hover:bg-[#86EFAC] cursor-pointer'
                : 'bg-white cursor-not-allowed opacity-60'
            }`}
          >
            <span style={{ display: 'inline-block', transform: 'scaleY(1.25)' }}>
              SAVE PDF
            </span>
          </button>

          {/* 3. SHARE PDF Button */}
          <button
            type="button"
            disabled={!cleanParty || isSharing}
            onClick={handleTriggerShare}
            style={{
              fontFamily: "'Calibri', sans-serif",
              fontWeight: 900,
              WebkitTextStroke: '0.4px currentColor',
            }}
            className={`w-full h-14 sm:h-16 rounded-[12px] border-[2.5px] border-slate-950 text-slate-950 text-[14px] sm:text-[15px] font-black shadow-xs transition-all uppercase flex items-center justify-center gap-1.5 tracking-wide whitespace-nowrap ${
              cleanParty && !isSharing
                ? 'bg-[#BBF7D0] hover:bg-[#86EFAC] cursor-pointer'
                : 'bg-white cursor-not-allowed opacity-60'
            }`}
          >
            {isSharing ? (
              <>
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin stroke-[2.75]" />
                <span style={{ display: 'inline-block', transform: 'scaleY(1.25)' }}>
                  PDF...
                </span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.75]" />
                <span style={{ display: 'inline-block', transform: 'scaleY(1.25)' }}>
                  PDF
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

