import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Share2 } from 'lucide-react';
import { BiltyRecord, CompanyId } from '../types';
import { CalendarDatePickerModal } from './CalendarDatePickerModal';
import { getInDateDay } from './SharePartyModal';

interface AddBiltyModalProps {
  isOpen: boolean;
  onClose: () => void;
  nextLrNumber?: string;
  defaultLrNo?: string;
  editingRecord?: BiltyRecord | null;
  existingRecords?: BiltyRecord[];
  activeCompany?: CompanyId;
  isSharing?: boolean;
  onSave?: (record: BiltyRecord) => void;
  onSaveAndSharePdf?: (record: BiltyRecord, pdfFileName: string) => void;
}

function formatToDdMmYyyy(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
}

interface FloatingFieldProps {
  id: string;
  label: string;
  type?: 'text' | 'date';
  value: string;
  onChange: (val: string) => void;
  uppercase?: boolean;
  onFieldClick?: () => void;
  readOnly?: boolean;
  disabled?: boolean;
  maxLength?: number;
  fillHex?: string;
  hasError?: boolean;
}

const OutlinedFloatingField: React.FC<FloatingFieldProps> = ({
  id,
  label,
  value,
  onChange,
  uppercase = false,
  onFieldClick,
  readOnly = false,
  disabled = false,
  maxLength,
  fillHex = '#DBEAFE',
  hasError = false,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [uniqueFieldName] = useState(
    () => `${id}_${Math.random().toString(36).slice(2, 9)}`
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isFloating = isFocused || value.length > 0;
  const hasValue = value.trim().length > 0;
  const activeBg = hasError ? '#FECACA' : hasValue ? fillHex : '#FFFFFF';

  const ensureVisibleAboveKeyboard = () => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => {
      containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 260);
  };

  return (
    <div
      ref={containerRef}
      className="relative pt-1 scroll-my-3"
      style={{ fontFamily: "'Calibri', sans-serif" }}
    >
      <fieldset
        style={{ backgroundColor: activeBg }}
        className={`relative w-full h-[52px] sm:h-16 m-0 p-0 border-[2.5px] ${
          hasError ? 'border-red-600' : 'border-slate-950'
        } rounded-[12px] transition-all duration-150 ${
          isFocused ? 'ring-2 ring-slate-900/20' : ''
        }`}
      >
        <legend
          align="center"
          className={`mx-auto h-0 text-[12px] sm:text-[14px] font-black uppercase tracking-wide select-none overflow-hidden transition-all duration-150 ${
            isFloating ? 'px-2 max-w-full' : 'px-0 max-w-0'
          }`}
        >
          <span className="opacity-0">{label}</span>
        </legend>

        <input
          id={uniqueFieldName}
          name={uniqueFieldName}
          type="search"
          inputMode="search"
          enterKeyHint="done"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize={uppercase ? 'characters' : 'off'}
          spellCheck={false}
          aria-autocomplete="none"
          data-form-type="other"
          data-lpignore="true"
          value={value}
          readOnly={readOnly}
          disabled={disabled}
          maxLength={maxLength}
          onClick={onFieldClick}
          onFocus={() => {
            setIsFocused(true);
            if (onFieldClick) {
              onFieldClick();
            } else {
              ensureVisibleAboveKeyboard();
            }
          }}
          onBlur={() => setIsFocused(false)}
          onChange={(e) => onChange(uppercase ? e.target.value.toUpperCase() : e.target.value)}
          style={{
            fontFamily: "'Calibri', sans-serif",
            fontWeight: 900,
            WebkitTextStroke: '0.45px #000',
            textAlign: 'center',
            transform: 'scaleY(1.2)',
            transformOrigin: 'center',
          }}
          className={`w-full h-full bg-transparent border-none px-2 text-[18px] sm:text-[20px] font-black text-slate-950 text-center tracking-wide outline-none appearance-none ${
            uppercase ? 'uppercase' : ''
          } ${readOnly ? 'cursor-pointer' : ''}`}
        />
      </fieldset>

      <label
        htmlFor={uniqueFieldName}
        style={{
          fontFamily: "'Calibri', sans-serif",
          fontWeight: 900,
          WebkitTextStroke: '0.4px #000',
          transform: isFloating
            ? 'translate(-50%, -50%) scaleY(1.22)'
            : 'translate(-50%, -50%) scaleY(1.2)',
          transformOrigin: 'center center',
        }}
        className={`pointer-events-none absolute left-1/2 font-black uppercase tracking-wide text-center whitespace-nowrap transition-all duration-150 ${
          isFloating
            ? 'top-1 text-[12px] sm:text-[14px] leading-none text-slate-950'
            : 'top-1/2 text-[17px] sm:text-[19px] leading-none text-slate-950'
        }`}
      >
        {label}
      </label>
    </div>
  );
};

export const AddBiltyModal: React.FC<AddBiltyModalProps> = ({
  isOpen,
  onClose,
  nextLrNumber,
  defaultLrNo,
  editingRecord,
  existingRecords = [],
  activeCompany,
  isSharing = false,
  onSave,
  onSaveAndSharePdf,
}) => {
  const effectiveLr = defaultLrNo || nextLrNumber || '8097';

  const [inDate, setInDate] = useState('');
  const [lrNo, setLrNo] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleSize, setVehicleSize] = useState('');
  const [fromLocation, setFromLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [partyName, setPartyName] = useState('');
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [viewportBox, setViewportBox] = useState<{ top: number; height: number } | null>(null);

  // Keep modal strictly sized and positioned inside the live visible viewport ABOVE the mobile keyboard
  useEffect(() => {
    if (!isOpen) {
      setViewportBox(null);
      return;
    }

    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const vv = window.visualViewport;
    const updateViewport = () => {
      if (vv) {
        setViewportBox({
          top: Math.max(0, vv.offsetTop),
          height: Math.max(220, vv.height),
        });
      } else {
        setViewportBox({
          top: 0,
          height: window.innerHeight,
        });
      }
    };

    updateViewport();
    if (vv) {
      vv.addEventListener('resize', updateViewport);
      vv.addEventListener('scroll', updateViewport);
    }
    window.addEventListener('resize', updateViewport);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      if (vv) {
        vv.removeEventListener('resize', updateViewport);
        vv.removeEventListener('scroll', updateViewport);
      }
      window.removeEventListener('resize', updateViewport);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      if (editingRecord) {
        setInDate(editingRecord.inDate || new Date().toISOString().split('T')[0]);
        setLrNo(editingRecord.lrNo || '');
        setVehicleNo(editingRecord.vehicleNo || '');
        setVehicleSize(editingRecord.vehicleSize || '');
        setFromLocation((editingRecord.fromCity || '').toUpperCase());
        setToLocation((editingRecord.toCity || '').toUpperCase());
        setPartyName((editingRecord.partyName || editingRecord.consigneeName || '').toUpperCase());
      } else {
        setInDate(new Date().toISOString().split('T')[0]);
        setLrNo(nextLrNumber || '8097');
        setVehicleNo('');
        setVehicleSize('');
        setFromLocation('');
        setToLocation('');
        setPartyName('');
      }
      setIsCalendarOpen(false);
    }
  }, [isOpen, nextLrNumber, editingRecord]);

  if (!isOpen) return null;

  const trimmedLr = lrNo.trim();
  const cleanFrom = fromLocation.trim().toUpperCase().slice(0, 128);
  const cleanTo = toLocation.trim().toUpperCase().slice(0, 128);
  const cleanParty = partyName.trim().toUpperCase().slice(0, 256);

  const isDuplicateLr =
    trimmedLr.length > 0 &&
    existingRecords.some((rec) => {
      if (editingRecord && rec.id === editingRecord.id) return false;
      const existingLr = String(rec.lrNo || '').trim();
      if (!existingLr) return false;
      if (existingLr.toUpperCase() === trimmedLr.toUpperCase()) return true;
      if (/^\d+$/.test(existingLr) && /^\d+$/.test(trimmedLr)) {
        return parseInt(existingLr, 10) === parseInt(trimmedLr, 10);
      }
      return false;
    });

  const isAllFilled =
    inDate.trim().length > 0 &&
    trimmedLr.length > 0 &&
    vehicleNo.trim().length > 0 &&
    vehicleSize.trim().length > 0;

  const canSave = isAllFilled && !isDuplicateLr && !isSharing;
  const canSharePdf = canSave;

  const buildRecordPayload = (markShared = false): BiltyRecord => {
    const finalInDate = inDate || new Date().toISOString().split('T')[0];
    const now = Date.now();

    if (editingRecord) {
      return {
        ...editingRecord,
        companyId: editingRecord.companyId || activeCompany || 'KRL',
        lrNo: (trimmedLr || effectiveLr).slice(0, 64),
        inDate: finalInDate,
        vehicleNo: vehicleNo.trim().toUpperCase().slice(0, 64),
        vehicleSize: vehicleSize.trim().toUpperCase().slice(0, 64),
        fromCity: cleanFrom,
        toCity: cleanTo,
        partyName: cleanParty,
        isShared: markShared ? true : Boolean(editingRecord.isShared),
        sharedAt: markShared ? now : editingRecord.sharedAt || 0,
        updatedAt: now,
      };
    }

    return {
      id: `bilty_${now}_${Math.random().toString(36).slice(2, 7)}`,
      companyId: activeCompany || 'KRL',
      lrNo: (trimmedLr || effectiveLr).slice(0, 64),
      date: '',
      inDate: finalInDate,
      vehicleNo: vehicleNo.trim().toUpperCase().slice(0, 64),
      vehicleSize: vehicleSize.trim().toUpperCase().slice(0, 64),
      fromCity: cleanFrom,
      toCity: cleanTo,
      consignorName: '',
      consignorAddress: '',
      consignorGst: '',
      consigneeName: '',
      consigneeAddress: '',
      consigneeGst: '',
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
      remarks: '',
      partyName: cleanParty,
      isShared: markShared,
      sharedAt: markShared ? now : 0,
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleSaveEntry = () => {
    if (!canSave) return;
    const newRecord = buildRecordPayload(false);
    if (onSave) {
      onSave(newRecord);
    }
    onClose();
  };

  const handleSharePdfEntry = () => {
    if (!canSharePdf) return;
    const newRecord = buildRecordPayload(true);
    const dd = getInDateDay(newRecord.inDate || newRecord.date);
    const lrPart = (newRecord.lrNo || 'LR').trim().toUpperCase();
    const finalBaseName = cleanParty
      ? `${lrPart} - ${dd} ${cleanParty}`
      : `${lrPart} - ${dd}`;

    if (onSaveAndSharePdf) {
      onSaveAndSharePdf(newRecord, finalBaseName);
    } else if (onSave) {
      onSave(newRecord);
      onClose();
    }
  };

  const effectiveCompany = editingRecord?.companyId || activeCompany;
  const isKtc = effectiveCompany === 'KTC';
  const topBoxFill = isKtc ? '#FEE2E2' : '#DBEAFE';

  return (
    <>
      <div
        style={{
          fontFamily: "'Calibri', sans-serif",
          ...(viewportBox
            ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px` }
            : {}),
        }}
        className="fixed inset-x-0 top-0 h-dvh z-50 flex items-start sm:items-center justify-center px-3 pt-2.5 pb-4 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto overscroll-contain"
        onClick={() => !isSharing && onClose()}
      >
        <div
          className="bg-white rounded-2xl w-full max-w-md border-2 border-slate-950 shadow-2xl overflow-hidden shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Unified 2x5 Grid (10 Boxes):
              Row 1: IN DATE | LR NO
              Row 2: GADI NO | FEET
              Row 3: FROM    | TO
              Row 4: KISKO DI | SAVE
              Row 5: CANCEL  | Share PDF */}
          <div className="p-3 sm:p-4 space-y-2">
            <div className="grid grid-cols-2 gap-x-2.5 sm:gap-x-3 gap-y-1.5 sm:gap-y-2">
              {/* Row 1 Left: IN DATE */}
              <OutlinedFloatingField
                id="krl_dt"
                label="IN DATE"
                type="date"
                value={formatToDdMmYyyy(inDate)}
                onChange={setInDate}
                onFieldClick={() => !isSharing && setIsCalendarOpen(true)}
                readOnly
                disabled={isSharing}
                fillHex={topBoxFill}
              />

              {/* Row 1 Right: LR NO */}
              <OutlinedFloatingField
                id="krl_lr"
                label="LR NO"
                value={lrNo}
                onChange={setLrNo}
                disabled={isSharing}
                maxLength={64}
                fillHex={topBoxFill}
                hasError={isDuplicateLr}
              />

              {/* Row 2 Left: VEHICLE NO */}
              <OutlinedFloatingField
                id="krl_vh"
                label="GADI NO"
                value={vehicleNo}
                onChange={setVehicleNo}
                uppercase
                disabled={isSharing}
                maxLength={64}
                fillHex={topBoxFill}
              />

              {/* Row 2 Right: VEHICLE SIZE */}
              <OutlinedFloatingField
                id="krl_sz"
                label="FEET"
                value={vehicleSize}
                onChange={setVehicleSize}
                uppercase
                disabled={isSharing}
                maxLength={64}
                fillHex={topBoxFill}
              />

              {/* Row 3 Left: FROM */}
              <OutlinedFloatingField
                id="krl_from"
                label="FROM"
                value={fromLocation}
                onChange={setFromLocation}
                uppercase
                disabled={isSharing}
                maxLength={128}
                fillHex="#DBEAFE"
              />

              {/* Row 3 Right: TO */}
              <OutlinedFloatingField
                id="krl_to"
                label="TO"
                value={toLocation}
                onChange={setToLocation}
                uppercase
                disabled={isSharing}
                maxLength={128}
                fillHex="#DBEAFE"
              />

              {/* Row 4 Left: KISKO DI (Party Name) */}
              <OutlinedFloatingField
                id="krl_party"
                label="KISKO DI"
                value={partyName}
                onChange={setPartyName}
                uppercase
                disabled={isSharing}
                maxLength={256}
                fillHex="#BBF7D0"
              />

              {/* Row 4 Right: SAVE Button */}
              <div className="pt-1">
                <button
                  type="button"
                  disabled={!canSave}
                  onClick={handleSaveEntry}
                  style={{
                    fontFamily: "'Calibri', sans-serif",
                    fontWeight: 900,
                    WebkitTextStroke: '0.45px currentColor',
                  }}
                  className={`w-full h-[52px] sm:h-16 rounded-[12px] border-[2.5px] border-slate-950 text-slate-950 text-[18px] sm:text-[20px] font-black shadow-xs transition-all uppercase flex items-center justify-center tracking-wide whitespace-nowrap ${
                    canSave
                      ? 'bg-[#BBF7D0] hover:bg-[#86EFAC] cursor-pointer'
                      : 'bg-white cursor-not-allowed opacity-60'
                  }`}
                >
                  <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                    SAVE
                  </span>
                </button>
              </div>

              {/* Row 5 Left: CANCEL Button */}
              <div className="pt-1">
                <button
                  type="button"
                  disabled={isSharing}
                  onClick={onClose}
                  style={{
                    fontFamily: "'Calibri', sans-serif",
                    fontWeight: 900,
                    WebkitTextStroke: '0.45px currentColor',
                  }}
                  className="w-full h-[52px] sm:h-16 rounded-[12px] border-[2.5px] border-slate-950 disabled:opacity-50 text-slate-950 text-[18px] sm:text-[20px] font-black shadow-xs transition-all cursor-pointer uppercase flex items-center justify-center tracking-wide whitespace-nowrap bg-[#FEF9C3] hover:bg-[#FEF08A]"
                >
                  <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                    CANCEL
                  </span>
                </button>
              </div>

              {/* Row 5 Right: SHARE PDF Button */}
              <div className="pt-1">
                <button
                  type="button"
                  disabled={!canSharePdf}
                  onClick={handleSharePdfEntry}
                  style={{
                    fontFamily: "'Calibri', sans-serif",
                    fontWeight: 900,
                    WebkitTextStroke: '0.45px currentColor',
                  }}
                  className={`w-full h-[52px] sm:h-16 rounded-[12px] border-[2.5px] border-slate-950 text-slate-950 text-[18px] sm:text-[20px] font-black shadow-xs transition-all uppercase flex items-center justify-center gap-2 tracking-wide whitespace-nowrap ${
                    canSharePdf
                      ? 'bg-[#FEF9C3] hover:bg-[#FEF08A] cursor-pointer'
                      : 'bg-white cursor-not-allowed opacity-60'
                  }`}
                >
                  {isSharing ? (
                    <>
                      <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin stroke-[2.75]" />
                      <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                        PDF...
                      </span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.75]" />
                      <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                        PDF
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Duplicate LR Warning Message */}
            {isDuplicateLr && (
              <div
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.4px currentColor',
                }}
                className="w-full h-11 rounded-[12px] bg-red-50 border-2 border-red-600 text-red-600 flex items-center justify-center px-3 text-center text-[15px] font-black uppercase tracking-wide"
              >
                <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                  YE LR PHLE SE EXISTS HAI
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Calendar Date Picker Modal */}
      <CalendarDatePickerModal
        isOpen={isCalendarOpen}
        selectedDate={inDate}
        onSelectDate={(dateStr) => setInDate(dateStr)}
        onClose={() => setIsCalendarOpen(false)}
      />
    </>
  );
};
