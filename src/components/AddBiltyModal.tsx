import React, { useState, useEffect } from 'react';
import { BiltyRecord, CompanyId, GstType } from '../types';
import { CalendarDatePickerModal } from './CalendarDatePickerModal';

interface AddBiltyModalProps {
  isOpen: boolean;
  initialFullMode?: boolean;
  onClose: () => void;
  nextLrNumber?: string;
  defaultLrNo?: string;
  editingRecord?: BiltyRecord | null;
  existingRecords?: BiltyRecord[];
  activeCompany?: CompanyId;
  onSave?: (record: BiltyRecord) => void;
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
  type?: 'text' | 'date' | 'number';
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  uppercase?: boolean;
  onFieldClick?: () => void;
  readOnly?: boolean;
  fillHex?: string;
  hasError?: boolean;
}

const OutlinedFloatingField: React.FC<FloatingFieldProps> = ({
  id,
  label,
  type = 'text',
  value,
  onChange,
  uppercase = false,
  onFieldClick,
  readOnly = false,
  fillHex = '#EFF6FF',
  hasError = false,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [uniqueFieldName] = useState(
    () => `${id}_${Math.random().toString(36).slice(2, 9)}`
  );
  const isFloating = isFocused || value.length > 0;

  return (
    <div className="relative" style={{ fontFamily: "'Calibri', sans-serif" }}>
      <fieldset
        style={{ backgroundColor: hasError ? '#FECACA' : fillHex }}
        className={`relative w-full h-16 m-0 p-0 border-2 ${
          hasError ? 'border-red-600' : 'border-slate-950'
        } rounded-[12px] transition-all ${
          isFocused ? 'ring-2 ring-slate-900/20' : ''
        }`}
      >
        <legend
          align="center"
          className={`mx-auto h-0 text-[13px] font-black uppercase tracking-wide select-none overflow-hidden transition-all duration-150 ${
            isFloating ? 'px-2 max-w-full' : 'px-0 max-w-0'
          }`}
        >
          <span className="opacity-0">{label}</span>
        </legend>

        <input
          id={uniqueFieldName}
          name={uniqueFieldName}
          type="search"
          inputMode={type === 'number' ? 'decimal' : 'search'}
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
          onClick={onFieldClick}
          onFocus={() => {
            setIsFocused(true);
            if (onFieldClick) onFieldClick();
          }}
          onBlur={() => setIsFocused(false)}
          onChange={(e) => {
            const raw = e.target.value;
            if (type === 'number') {
              const cleaned = raw.replace(/[^0-9.]/g, '');
              onChange(cleaned);
            } else {
              onChange(uppercase ? raw.toUpperCase() : raw);
            }
          }}
          style={{
            fontFamily: "'Calibri', sans-serif",
            fontWeight: 900,
            WebkitTextStroke: '0.45px #000',
            textAlign: 'center',
            transform: 'scaleY(1.25)',
            transformOrigin: 'center',
          }}
          className={`w-full h-full bg-transparent border-none px-3.5 text-[18px] font-black text-slate-950 text-center tracking-wide outline-none appearance-none ${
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
            ? 'translate(-50%, -50%) scaleY(1.28)'
            : 'translate(-50%, -50%) scaleY(1.25)',
          transformOrigin: 'center center',
        }}
        className={`pointer-events-none absolute left-1/2 font-black uppercase tracking-wide text-center whitespace-nowrap transition-all duration-150 ${
          isFloating
            ? 'top-0 text-[13px] leading-none text-slate-950'
            : 'top-1/2 text-[16px] leading-none text-slate-950'
        }`}
      >
        {label}
      </label>
    </div>
  );
};

function hasExtraBiltyFields(rec?: BiltyRecord | null): boolean {
  if (!rec) return false;
  return Boolean(
    (rec.date && rec.date.trim()) ||
      (rec.fromCity && rec.fromCity.trim()) ||
      (rec.toCity && rec.toCity.trim()) ||
      (rec.consignorName && rec.consignorName.trim()) ||
      (rec.consignorGst && rec.consignorGst.trim()) ||
      (rec.consignorAddress && rec.consignorAddress.trim()) ||
      (rec.consigneeName && rec.consigneeName.trim()) ||
      (rec.consigneeGst && rec.consigneeGst.trim()) ||
      (rec.consigneeAddress && rec.consigneeAddress.trim()) ||
      (rec.goodsDescription && rec.goodsDescription.trim()) ||
      (rec.quantity && rec.quantity.trim()) ||
      (rec.sealNumber && rec.sealNumber.trim()) ||
      (rec.netWeight && rec.netWeight.trim()) ||
      (rec.invoiceNo && rec.invoiceNo.trim()) ||
      (rec.invoiceValue && rec.invoiceValue.trim()) ||
      (rec.eWayBillNo && rec.eWayBillNo.trim()) ||
      Number(rec.freight) > 0 ||
      Number(rec.otherCharges) > 0 ||
      Number(rec.advance) > 0
  );
}

export const AddBiltyModal: React.FC<AddBiltyModalProps> = ({
  isOpen,
  initialFullMode = false,
  onClose,
  nextLrNumber,
  defaultLrNo,
  editingRecord,
  existingRecords = [],
  activeCompany,
  onSave,
}) => {
  const effectiveLr = defaultLrNo || nextLrNumber || '8097';
  const effectiveCompany = editingRecord?.companyId || activeCompany;
  const isKtc = effectiveCompany === 'KTC';
  const defaultGstRate = isKtc ? 5 : 18;

  // Core 4 Required Fields
  const [inDate, setInDate] = useState('');
  const [lrNo, setLrNo] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleSize, setVehicleSize] = useState('');

  // Full Bilty Mode Toggle & Optional Fields
  const [isFullMode, setIsFullMode] = useState(false);
  const [biltyDate, setBiltyDate] = useState('');
  const [fromCity, setFromCity] = useState('');
  const [toCity, setToCity] = useState('');
  const [consignorName, setConsignorName] = useState('');
  const [consignorGst, setConsignorGst] = useState('');
  const [consignorAddress, setConsignorAddress] = useState('');
  const [consigneeName, setConsigneeName] = useState('');
  const [consigneeGst, setConsigneeGst] = useState('');
  const [consigneeAddress, setConsigneeAddress] = useState('');
  const [goodsDescription, setGoodsDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [sealNumber, setSealNumber] = useState('');
  const [netWeight, setNetWeight] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceValue, setInvoiceValue] = useState('');
  const [eWayBillNo, setEWayBillNo] = useState('');
  const [freightStr, setFreightStr] = useState('');
  const [otherChargesStr, setOtherChargesStr] = useState('');
  const [advanceStr, setAdvanceStr] = useState('');
  const [gstType, setGstType] = useState<GstType>('NONE');

  // Calendar Picker target ('inDate' or 'biltyDate')
  const [calendarTarget, setCalendarTarget] = useState<'inDate' | 'biltyDate' | null>(null);

  useEffect(() => {
    if (isOpen) {
      const todayIso = new Date().toISOString().split('T')[0];
      if (editingRecord) {
        setInDate(editingRecord.inDate || todayIso);
        setLrNo(editingRecord.lrNo || '');
        setVehicleNo(editingRecord.vehicleNo || '');
        setVehicleSize(editingRecord.vehicleSize || '');

        setBiltyDate(editingRecord.date || '');
        setFromCity(editingRecord.fromCity || '');
        setToCity(editingRecord.toCity || '');
        setConsignorName(editingRecord.consignorName || '');
        setConsignorGst(editingRecord.consignorGst || '');
        setConsignorAddress(editingRecord.consignorAddress || '');
        setConsigneeName(editingRecord.consigneeName || '');
        setConsigneeGst(editingRecord.consigneeGst || '');
        setConsigneeAddress(editingRecord.consigneeAddress || '');
        setGoodsDescription(editingRecord.goodsDescription || '');
        setQuantity(editingRecord.quantity || '');
        setSealNumber(editingRecord.sealNumber || '');
        setNetWeight(editingRecord.netWeight || '');
        setInvoiceNo(editingRecord.invoiceNo || '');
        setInvoiceValue(editingRecord.invoiceValue || '');
        setEWayBillNo(editingRecord.eWayBillNo || '');
        setFreightStr(editingRecord.freight ? String(editingRecord.freight) : '');
        setOtherChargesStr(editingRecord.otherCharges ? String(editingRecord.otherCharges) : '');
        setAdvanceStr(editingRecord.advance ? String(editingRecord.advance) : '');
        if (
          editingRecord.sgstAmount > 0 ||
          editingRecord.cgstAmount > 0 ||
          editingRecord.gstType === 'CGST_SGST'
        ) {
          setGstType('CGST_SGST');
        } else if (editingRecord.igstAmount > 0) {
          setGstType('IGST');
        } else {
          setGstType('NONE');
        }

        setIsFullMode(Boolean(initialFullMode || hasExtraBiltyFields(editingRecord)));
      } else {
        setInDate(todayIso);
        setLrNo(nextLrNumber || '8097');
        setVehicleNo('');
        setVehicleSize('');

        setBiltyDate(initialFullMode ? todayIso : '');
        setFromCity('');
        setToCity('');
        setConsignorName('');
        setConsignorGst('');
        setConsignorAddress('');
        setConsigneeName('');
        setConsigneeGst('');
        setConsigneeAddress('');
        setGoodsDescription('');
        setQuantity('');
        setSealNumber('');
        setNetWeight('');
        setInvoiceNo('');
        setInvoiceValue('');
        setEWayBillNo('');
        setFreightStr('');
        setOtherChargesStr('');
        setAdvanceStr('');
        setGstType('NONE');
        setIsFullMode(Boolean(initialFullMode));
      }
      setCalendarTarget(null);
    }
  }, [isOpen, nextLrNumber, editingRecord, initialFullMode]);

  if (!isOpen) return null;

  const trimmedLr = lrNo.trim();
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

  // Only the 4 core boxes are required; all Full Bilty fields are optional
  const isAllFilled =
    inDate.trim().length > 0 &&
    trimmedLr.length > 0 &&
    vehicleNo.trim().length > 0 &&
    vehicleSize.trim().length > 0;

  const canSave = isAllFilled && !isDuplicateLr;

  // Live Freight & GST Calculation
  const freightNum = parseFloat(freightStr) || 0;
  const otherChargesNum = parseFloat(otherChargesStr) || 0;
  const advanceNum = parseFloat(advanceStr) || 0;
  const totalNum = freightNum + otherChargesNum;

  let sgstAmount = 0;
  let cgstAmount = 0;
  let igstAmount = 0;
  if (totalNum > 0) {
    if (gstType === 'CGST_SGST') {
      const halfRate = defaultGstRate / 2;
      sgstAmount = Math.round(((totalNum * halfRate) / 100) * 100) / 100;
      cgstAmount = Math.round(((totalNum * halfRate) / 100) * 100) / 100;
    } else if (gstType === 'IGST') {
      igstAmount = Math.round(((totalNum * defaultGstRate) / 100) * 100) / 100;
    }
  }
  const grandTotalNum = Math.round((totalNum + sgstAmount + cgstAmount + igstAmount) * 100) / 100;
  const balanceNum = Math.max(0, Math.round((grandTotalNum - advanceNum) * 100) / 100);

  const handleSaveEntry = () => {
    if (!canSave) return;

    const finalInDate = inDate || new Date().toISOString().split('T')[0];

    const newRecord: BiltyRecord = editingRecord
      ? {
          ...editingRecord,
          lrNo: trimmedLr || effectiveLr,
          date: biltyDate.trim(),
          inDate: finalInDate,
          vehicleNo: vehicleNo.trim().toUpperCase(),
          vehicleSize: vehicleSize.trim().toUpperCase(),
          fromCity: fromCity.trim().toUpperCase(),
          toCity: toCity.trim().toUpperCase(),
          consignorName: consignorName.trim().toUpperCase(),
          consignorGst: consignorGst.trim().toUpperCase(),
          consignorAddress: consignorAddress.trim().toUpperCase(),
          consigneeName: consigneeName.trim().toUpperCase(),
          consigneeGst: consigneeGst.trim().toUpperCase(),
          consigneeAddress: consigneeAddress.trim().toUpperCase(),
          goodsDescription: goodsDescription.trim().toUpperCase(),
          quantity: quantity.trim().toUpperCase(),
          sealNumber: sealNumber.trim().toUpperCase(),
          netWeight: netWeight.trim().toUpperCase(),
          invoiceNo: invoiceNo.trim().toUpperCase(),
          invoiceValue: invoiceValue.trim(),
          eWayBillNo: eWayBillNo.trim().toUpperCase(),
          freight: freightNum,
          otherCharges: otherChargesNum,
          total: totalNum,
          gstType: gstType,
          gstRate: defaultGstRate,
          sgstAmount,
          cgstAmount,
          igstAmount,
          grandTotal: grandTotalNum,
          advance: advanceNum,
          balance: balanceNum,
          updatedAt: Date.now(),
        }
      : {
          id: `bilty_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          lrNo: trimmedLr || effectiveLr,
          date: biltyDate.trim(),
          inDate: finalInDate,
          vehicleNo: vehicleNo.trim().toUpperCase(),
          vehicleSize: vehicleSize.trim().toUpperCase(),
          fromCity: fromCity.trim().toUpperCase(),
          toCity: toCity.trim().toUpperCase(),
          consignorName: consignorName.trim().toUpperCase(),
          consignorAddress: consignorAddress.trim().toUpperCase(),
          consignorGst: consignorGst.trim().toUpperCase(),
          consigneeName: consigneeName.trim().toUpperCase(),
          consigneeAddress: consigneeAddress.trim().toUpperCase(),
          consigneeGst: consigneeGst.trim().toUpperCase(),
          goodsDescription: goodsDescription.trim().toUpperCase(),
          quantity: quantity.trim().toUpperCase(),
          sealNumber: sealNumber.trim().toUpperCase(),
          netWeight: netWeight.trim().toUpperCase(),
          invoiceNo: invoiceNo.trim().toUpperCase(),
          invoiceValue: invoiceValue.trim(),
          eWayBillNo: eWayBillNo.trim().toUpperCase(),
          freight: freightNum,
          otherCharges: otherChargesNum,
          total: totalNum,
          gstType: gstType,
          gstRate: defaultGstRate,
          sgstAmount,
          cgstAmount,
          igstAmount,
          grandTotal: grandTotalNum,
          advance: advanceNum,
          balance: balanceNum,
          paymentMode: 'TO_BE_BILLED',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

    if (onSave) {
      onSave(newRecord);
    }
    onClose();
  };

  const boxFill = isKtc ? '#FEE2E2' : '#DBEAFE';

  return (
    <>
      <div
        style={{ fontFamily: "'Calibri', sans-serif" }}
        className="fixed inset-0 z-50 flex items-start pt-6 sm:items-center sm:pt-3 justify-center p-3 bg-slate-900/50 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          className={`bg-white rounded-2xl w-full ${
            isFullMode ? 'max-w-lg' : 'max-w-md'
          } max-h-[88vh] border-2 border-slate-950 shadow-2xl overflow-hidden flex flex-col`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Scrollable Form Fields Container */}
          <div className="p-4 pt-6 space-y-4 overflow-y-auto flex-1">
            {/* Core 4 Outlined Highlighted Colored Floating-Label Grid Boxes */}
            <div className="grid grid-cols-2 gap-4">
              <OutlinedFloatingField
                id="krl_dt"
                label="IN DATE"
                type="date"
                value={formatToDdMmYyyy(inDate)}
                onChange={setInDate}
                onFieldClick={() => setCalendarTarget('inDate')}
                readOnly
                fillHex={boxFill}
              />

              <OutlinedFloatingField
                id="krl_lr"
                label="LR NO"
                value={lrNo}
                onChange={setLrNo}
                fillHex={boxFill}
                hasError={isDuplicateLr}
              />

              <OutlinedFloatingField
                id="krl_vh"
                label="GADI NO"
                value={vehicleNo}
                onChange={setVehicleNo}
                uppercase
                fillHex={boxFill}
              />

              <OutlinedFloatingField
                id="krl_sz"
                label="FEET"
                value={vehicleSize}
                onChange={setVehicleSize}
                uppercase
                fillHex={boxFill}
              />
            </div>

            {/* Duplicate LR Warning Message */}
            {isDuplicateLr && (
              <div
                style={{
                  fontFamily: "'Calibri', sans-serif",
                  fontWeight: 900,
                  WebkitTextStroke: '0.4px currentColor',
                }}
                className="w-full h-12 rounded-[12px] bg-red-50 border-2 border-red-600 text-red-600 flex items-center justify-center px-3 text-center text-[16px] font-black uppercase tracking-wide"
              >
                <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                  YE LR PHLE SE EXISTS HAI
                </span>
              </div>
            )}

            {/* Toggle Button inside Popup to Open / Hide Full Bilty Boxes */}
            <button
              type="button"
              onClick={() => {
                setIsFullMode((prev) => {
                  const next = !prev;
                  if (next && !biltyDate) {
                    setBiltyDate(inDate || new Date().toISOString().split('T')[0]);
                  }
                  return next;
                });
              }}
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.35px currentColor',
              }}
              className={`w-full h-11 rounded-[12px] border-2 border-slate-950 text-[15px] font-black uppercase tracking-wide flex items-center justify-center transition-all cursor-pointer ${
                isFullMode
                  ? 'bg-slate-900 text-white'
                  : isKtc
                  ? 'bg-white hover:bg-red-50 text-red-950'
                  : 'bg-white hover:bg-blue-50 text-blue-950'
              }`}
            >
              <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                {isFullMode ? 'SHORT BILTY (4 BOX)' : 'FULL BILTY FILL KAREIN +'}
              </span>
            </button>

            {/* Expanded Full Bilty Optional Fields */}
            {isFullMode && (
              <div className="space-y-4 pt-2 border-t-2 border-slate-200">
                {/* 1. Bilty Date & Route (From / To) */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <OutlinedFloatingField
                      id="krl_bdt"
                      label="BILTY DATE"
                      type="date"
                      value={formatToDdMmYyyy(biltyDate)}
                      onChange={setBiltyDate}
                      onFieldClick={() => setCalendarTarget('biltyDate')}
                      readOnly
                      fillHex={boxFill}
                    />
                  </div>

                  <OutlinedFloatingField
                    id="krl_from"
                    label="FROM"
                    value={fromCity}
                    onChange={setFromCity}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_to"
                    label="TO"
                    value={toCity}
                    onChange={setToCity}
                    uppercase
                    fillHex={boxFill}
                  />
                </div>

                {/* 2. Consignor Details */}
                <div className="grid grid-cols-2 gap-4">
                  <OutlinedFloatingField
                    id="krl_cnr"
                    label="CONSIGNOR"
                    value={consignorName}
                    onChange={setConsignorName}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_cnr_gst"
                    label="CONSIGNOR GST"
                    value={consignorGst}
                    onChange={setConsignorGst}
                    uppercase
                    fillHex={boxFill}
                  />

                  <div className="col-span-2">
                    <OutlinedFloatingField
                      id="krl_cnr_addr"
                      label="CONSIGNOR ADDRESS"
                      value={consignorAddress}
                      onChange={setConsignorAddress}
                      uppercase
                      fillHex={boxFill}
                    />
                  </div>
                </div>

                {/* 3. Consignee Details */}
                <div className="grid grid-cols-2 gap-4">
                  <OutlinedFloatingField
                    id="krl_cne"
                    label="CONSINEE"
                    value={consigneeName}
                    onChange={setConsigneeName}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_cne_gst"
                    label="CONSINEE GST"
                    value={consigneeGst}
                    onChange={setConsigneeGst}
                    uppercase
                    fillHex={boxFill}
                  />

                  <div className="col-span-2">
                    <OutlinedFloatingField
                      id="krl_cne_addr"
                      label="CONSINEE ADDRESS"
                      value={consigneeAddress}
                      onChange={setConsigneeAddress}
                      uppercase
                      fillHex={boxFill}
                    />
                  </div>
                </div>

                {/* 4. Goods, Quantity, Weight, Seal, Invoice & E-Way Bill */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <OutlinedFloatingField
                      id="krl_goods"
                      label="WHAT IS THE GOODS"
                      value={goodsDescription}
                      onChange={setGoodsDescription}
                      uppercase
                      fillHex={boxFill}
                    />
                  </div>

                  <OutlinedFloatingField
                    id="krl_qty"
                    label="QUANTITY"
                    value={quantity}
                    onChange={setQuantity}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_seal"
                    label="SEAL NUMBER"
                    value={sealNumber}
                    onChange={setSealNumber}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_wt"
                    label="NET WEIGHT"
                    value={netWeight}
                    onChange={setNetWeight}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_inv_no"
                    label="INVOICE NO"
                    value={invoiceNo}
                    onChange={setInvoiceNo}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_inv_val"
                    label="INVOICE VALUE"
                    value={invoiceValue}
                    onChange={setInvoiceValue}
                    uppercase
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_ewb"
                    label="E-WAY BILL NO"
                    value={eWayBillNo}
                    onChange={setEWayBillNo}
                    uppercase
                    fillHex={boxFill}
                  />
                </div>

                {/* 5. Freight, GST & Advance */}
                <div className="grid grid-cols-2 gap-4">
                  <OutlinedFloatingField
                    id="krl_frt"
                    label="FRIEGHT"
                    type="number"
                    value={freightStr}
                    onChange={setFreightStr}
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_oth"
                    label="OTHER CHARGES"
                    type="number"
                    value={otherChargesStr}
                    onChange={setOtherChargesStr}
                    fillHex={boxFill}
                  />

                  {/* GST Selector Buttons */}
                  <div className="col-span-2 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setGstType('NONE')}
                      style={{
                        fontFamily: "'Calibri', sans-serif",
                        fontWeight: 900,
                        WebkitTextStroke: '0.35px currentColor',
                      }}
                      className={`h-11 rounded-[10px] border-2 border-slate-950 text-[13px] font-black uppercase tracking-wide flex items-center justify-center cursor-pointer transition-all ${
                        gstType === 'NONE'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-950 hover:bg-slate-100'
                      }`}
                    >
                      <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                        NO GST
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setGstType('CGST_SGST')}
                      style={{
                        fontFamily: "'Calibri', sans-serif",
                        fontWeight: 900,
                        WebkitTextStroke: '0.35px currentColor',
                      }}
                      className={`h-11 rounded-[10px] border-2 border-slate-950 text-[13px] font-black uppercase tracking-wide flex items-center justify-center cursor-pointer transition-all ${
                        gstType === 'CGST_SGST'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-950 hover:bg-slate-100'
                      }`}
                    >
                      <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                        CGST+SGST ({defaultGstRate / 2}+{defaultGstRate / 2}%)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setGstType('IGST')}
                      style={{
                        fontFamily: "'Calibri', sans-serif",
                        fontWeight: 900,
                        WebkitTextStroke: '0.35px currentColor',
                      }}
                      className={`h-11 rounded-[10px] border-2 border-slate-950 text-[13px] font-black uppercase tracking-wide flex items-center justify-center cursor-pointer transition-all ${
                        gstType === 'IGST'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-950 hover:bg-slate-100'
                      }`}
                    >
                      <span style={{ display: 'inline-block', transform: 'scaleY(1.22)' }}>
                        IGST ({defaultGstRate}%)
                      </span>
                    </button>
                  </div>

                  <OutlinedFloatingField
                    id="krl_adv"
                    label="ADVANCE"
                    type="number"
                    value={advanceStr}
                    onChange={setAdvanceStr}
                    fillHex={boxFill}
                  />

                  <OutlinedFloatingField
                    id="krl_bal"
                    label="BALANCE"
                    value={balanceNum > 0 ? String(balanceNum) : ''}
                    onChange={() => {}}
                    readOnly
                    fillHex={boxFill}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Pinned Equal-Size Dialog Action Buttons (Blue on Roadlines, Red on Transport) */}
          <div className="p-4 pt-2 bg-white border-t border-slate-200 grid grid-cols-2 gap-4 shrink-0">
            <button
              type="button"
              onClick={onClose}
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.4px currentColor',
              }}
              className={`w-full h-14 rounded-[12px] border-2 border-slate-950 text-slate-950 text-[18px] font-black shadow-xs transition-all cursor-pointer uppercase flex items-center justify-center tracking-wide ${
                isKtc
                  ? 'bg-[#FEE2E2] hover:bg-[#FECACA]'
                  : 'bg-[#DBEAFE] hover:bg-[#BFDBFE]'
              }`}
            >
              <span style={{ display: 'inline-block', transform: 'scaleY(1.25)' }}>
                CANCEL
              </span>
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={handleSaveEntry}
              style={{
                fontFamily: "'Calibri', sans-serif",
                fontWeight: 900,
                WebkitTextStroke: '0.4px currentColor',
              }}
              className={`w-full h-14 rounded-[12px] border-2 border-slate-950 text-slate-950 text-[18px] font-black shadow-xs transition-all uppercase flex items-center justify-center tracking-wide ${
                canSave
                  ? 'bg-[#BBF7D0] hover:bg-[#86EFAC] cursor-pointer'
                  : 'bg-white cursor-not-allowed'
              }`}
            >
              <span style={{ display: 'inline-block', transform: 'scaleY(1.25)' }}>
                SAVE
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Date Picker Modal for either IN DATE or BILTY DATE */}
      <CalendarDatePickerModal
        isOpen={calendarTarget !== null}
        selectedDate={calendarTarget === 'biltyDate' ? biltyDate || inDate : inDate}
        onSelectDate={(dateStr) => {
          if (calendarTarget === 'biltyDate') {
            setBiltyDate(dateStr);
          } else {
            setInDate(dateStr);
          }
        }}
        onClose={() => setCalendarTarget(null)}
      />
    </>
  );
};
