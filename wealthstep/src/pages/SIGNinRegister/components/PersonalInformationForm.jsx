import { memo } from 'react'
import { Link } from 'react-router-dom'

const cities = [
  'Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Ahmedabad', 'Chennai', 'Kolkata',
  'Pune', 'Jaipur', 'Surat', 'Lucknow', 'Kanpur', 'Nagpur', 'Indore', 'Thane',
  'Bhopal', 'Visakhapatnam', 'Pimpri-Chinchwad', 'Patna', 'Vadodara', 'Ghaziabad',
  'Ludhiana', 'Agra', 'Nashik', 'Faridabad', 'Meerut', 'Rajkot', 'Varanasi',
  'Srinagar', 'Amritsar', 'Noida', 'Ranchi', 'Coimbatore', 'Jodhpur', 'Madurai',
  'Raipur', 'Kota', 'Guwahati', 'Chandigarh', 'Mysore', 'Bhubaneswar', 'Navi Mumbai',
  'Dehradun', 'Jammu', 'Aurangabad', 'Vijayawada', 'Gwalior', 'Jabalpur',
]
const countries = ['India', 'United States', 'United Kingdom', 'Canada', 'Australia', 'United Arab Emirates']
const birthDays = Array.from({ length: 31 }, (_, index) => String(index + 1))
const birthMonths = Array.from({ length: 12 }, (_, index) => String(index + 1))
const birthYears = Array.from(
  { length: 100 },
  (_, index) => String(new Date().getFullYear() - index),
)

function PersonalInformationForm({
  onSubmit,
  profile,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  status,
  setStatus,
  birthDay,
  setBirthDay,
  birthMonth,
  setBirthMonth,
  birthYear,
  setBirthYear,
  phoneCountryCode,
  setPhoneCountryCode,
  phoneNumber,
  setPhoneNumber,
  addressLine,
  setAddressLine,
  city,
  setCity,
  country,
  setCountry,
  zipCode,
  setZipCode,
  notes,
  setNotes,
  riskAnswers,
  riskQuestions,
  setRiskQuestionIndex,
  setRiskQuestionnaireOpen,
}) {
  const riskProfileComplete = riskAnswers.length === riskQuestions.length &&
    riskAnswers.every((answer) => typeof answer === 'string' && answer.trim())

  return (
    <form id="customer-info-form" onSubmit={onSubmit} noValidate className="min-w-0 space-y-4">
      <section id="personal-details" className="scroll-mt-24 rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <div className="mb-6 border-b border-[#f0f1f6] pb-4">
          <h2 className="text-sm font-bold tracking-wide text-[#343b63]">PERSONAL INFORMATION</h2>
        </div>
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <div>
            <label htmlFor="first-name" className="mb-1.5 block text-xs font-medium text-[#68708f]">First name <span className="text-[#4059e8]">*</span></label>
            <input id="first-name" type="text" value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="Enter first name" autoComplete="given-name" className="h-11 w-full rounded-lg border border-[#e4e7f0] px-3.5 text-sm text-[#3d4568] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required />
          </div>
          <div>
            <label htmlFor="last-name" className="mb-1.5 block text-xs font-medium text-[#68708f]">Last name <span className="text-[#4059e8]">*</span></label>
            <input id="last-name" type="text" value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Enter last name" autoComplete="family-name" className="h-11 w-full rounded-lg border border-[#e4e7f0] px-3.5 text-sm text-[#3d4568] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required />
          </div>
          <div>
            <label htmlFor="status" className="mb-1.5 block text-xs font-medium text-[#68708f]">Status <span className="text-[#4059e8]">*</span></label>
            <select id="status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 w-full rounded-lg border border-[#e4e7f0] bg-white px-3.5 text-sm text-[#596383] outline-none transition focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required>
              <option value="">Please select</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Prospect">Prospect</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#68708f]">Date of birth <span className="text-[#4059e8]">*</span></label>
            <div className="grid grid-cols-3 gap-2">
              <select aria-label="Birth day" value={birthDay} onChange={(event) => setBirthDay(event.target.value)} className="h-11 min-w-0 rounded-lg border border-[#e4e7f0] bg-white px-2 text-sm text-[#596383] outline-none focus:border-[#7188ff]" required>
                <option value="">DD</option>
                {birthDays.map((day) => <option key={day} value={day}>{day.padStart(2, '0')}</option>)}
              </select>
              <select aria-label="Birth month" value={birthMonth} onChange={(event) => setBirthMonth(event.target.value)} className="h-11 min-w-0 rounded-lg border border-[#e4e7f0] bg-white px-2 text-sm text-[#596383] outline-none focus:border-[#7188ff]" required>
                <option value="">MM</option>
                {birthMonths.map((month) => <option key={month} value={month}>{month.padStart(2, '0')}</option>)}
              </select>
              <select aria-label="Birth year" value={birthYear} onChange={(event) => setBirthYear(event.target.value)} className="h-11 min-w-0 rounded-lg border border-[#e4e7f0] bg-white px-2 text-sm text-[#596383] outline-none focus:border-[#7188ff]" required>
                <option value="">YYYY</option>
                {birthYears.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-[#68708f]">Email address</label>
            <input id="email" type="email" value={profile?.email || ''} readOnly placeholder="Email from account" className="h-11 w-full rounded-lg border border-[#e4e7f0] bg-[#f8f9fc] px-3.5 text-sm text-[#596383] outline-none" />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-xs font-medium text-[#68708f]">Phone number <span className="text-[#4059e8]">*</span></label>
            <div className="flex gap-2">
              <select aria-label="Phone country code" value={phoneCountryCode} onChange={(event) => setPhoneCountryCode(event.target.value)} className="h-11 w-24 shrink-0 rounded-lg border border-[#e4e7f0] bg-white px-2 text-sm text-[#596383] outline-none focus:border-[#7188ff]">
                <option value="+91">+91</option>
                <option value="+1">+1</option>
                <option value="+44">+44</option>
                <option value="+61">+61</option>
              </select>
              <input id="phone" type="tel" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Phone number" maxLength={10} inputMode="numeric" autoComplete="tel-national" className="h-11 min-w-0 flex-1 rounded-lg border border-[#e4e7f0] px-3.5 text-sm text-[#3d4568] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required />
            </div>
          </div>
        </div>
      </section>

      <section id="personal-address" className="scroll-mt-24 rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <div className="mb-6 border-b border-[#f0f1f6] pb-4">
          <h2 className="text-sm font-bold tracking-wide text-[#343b63]">PERSONAL ADDRESS</h2>
          <p className="mt-1 text-xs leading-5 text-[#596383]">Where can we reach the customer?</p>
        </div>
        <div className="space-y-4">
          <div>
            <label htmlFor="address" className="mb-1.5 block text-xs font-medium text-[#68708f]">Street address <span className="text-[#4059e8]">*</span></label>
            <textarea id="address" value={addressLine} onChange={(event) => setAddressLine(event.target.value)} placeholder="Building, street, area" rows={3} autoComplete="street-address" className="w-full resize-y rounded-lg border border-[#e4e7f0] px-3.5 py-3 text-sm text-[#3d4568] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="city" className="mb-1.5 block text-xs font-medium text-[#68708f]">City <span className="text-[#4059e8]">*</span></label>
              <select id="city" value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" className="h-11 w-full rounded-lg border border-[#e4e7f0] bg-white px-3.5 text-sm text-[#596383] outline-none transition focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required>
                <option value="">Please select</option>
                {cities.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="country" className="mb-1.5 block text-xs font-medium text-[#68708f]">Country <span className="text-[#4059e8]">*</span></label>
              <select id="country" value={country} onChange={(event) => setCountry(event.target.value)} autoComplete="country-name" className="h-11 w-full rounded-lg border border-[#e4e7f0] bg-white px-3.5 text-sm text-[#596383] outline-none transition focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required>
                <option value="">Please select</option>
                {countries.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pin-code" className="mb-1.5 block text-xs font-medium text-[#68708f]">PIN code <span className="text-[#4059e8]">*</span></label>
              <input id="pin-code" type="text" value={zipCode} onChange={(event) => setZipCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit PIN code" maxLength={6} inputMode="numeric" autoComplete="postal-code" className="h-11 w-full rounded-lg border border-[#e4e7f0] px-3.5 text-sm text-[#3d4568] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" required />
            </div>
          </div>
        </div>
      </section>

      <section id="customer-notes" className="scroll-mt-24 rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <div className="mb-4 border-b border-[#f0f1f6] pb-4">
          <h2 className="text-sm font-bold tracking-wide text-[#343b63]">NOTES</h2>
        </div>
        <label htmlFor="customer-notes" className="mb-1.5 block text-xs font-medium text-[#68708f]">Notes</label>
        <textarea id="customer-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add notes about customer" rows={3} className="w-full resize-y rounded-lg border border-[#e4e7f0] px-3.5 py-3 text-sm text-[#3d4568] outline-none transition placeholder:text-[#68708f] focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10" />
      </section>

      <section id="risk-profile" className="scroll-mt-24 rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
        <h2 className="text-sm font-bold tracking-wide text-[#343b63]">RISK PROFILE <span className="text-[#4059e8]">*</span></h2>
        <p className="mt-1 text-xs text-[#596383]">Complete this questionnaire before continuing to Pricing.</p>
        <button type="button" onClick={() => {
          setRiskQuestionIndex(0)
          setRiskQuestionnaireOpen(true)
        }} className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full border border-[#526cff] px-6 text-xs font-semibold text-[#4059e8] transition hover:bg-[#4059e8] hover:text-white">
          {riskProfileComplete ? 'Review questionnaire' : 'Take the questionnaire'}
        </button>
        {riskProfileComplete && (
          <p className="mt-2 text-xs text-[#596383]">Questionnaire completed</p>
        )}
      </section>

      <div className="flex flex-col-reverse gap-3 pb-2 sm:flex-row sm:justify-end">
        <Link to="/customers-list" className="inline-flex h-11 items-center justify-center rounded-lg border border-[#dfe3ef] bg-white px-6 text-sm font-medium text-[#68708f] transition hover:bg-[#f8f9fc]">
          Cancel
        </Link>
      </div>
    </form>
  )
}

export default memo(PersonalInformationForm)
