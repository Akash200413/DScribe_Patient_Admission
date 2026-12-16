
import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_URL = 'https://dscribe-patient-admission.ethiodeploy.app';

const wards = [
  'General Ward',
  'ICU',
  'Emergency',
  'Private Ward',
  'Pediatrics',
]

const departments = [
  'Cardiology',
  'Neurology',
  'Orthopedics',
  'General Medicine',
  'Pediatrics',
]

const doctors = [
  'Dr. Ananya Rao',
  'Dr. Rahul Sharma',
  'Dr. Priya Nair',
  'Dr. Kiran Kumar',
  'Dr Sharma',
]

const today = new Date().toLocaleDateString('en-CA')

const emptyForm = {
  name: '',
  age: '',
  gender: '',
  ward: '',
  department: '',
  doctor: '',
  admissionDate: today,
  status: 'Admitted',
}

// Convert backend data into frontend format
function fromApiPatient(patient) {
  return {
    ...patient,
    admissionDate: patient.admission_date,
  }
}

// Convert frontend data into backend format
function toApiPatient(patient) {
  return {
    name: patient.name.trim(),
    age: Number(patient.age),
    gender: patient.gender,
    ward: patient.ward,
    department: patient.department,
    doctor: patient.doctor,
    admission_date: patient.admissionDate,
    status: patient.status,
  }
}

// Common API request handler
async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const message = Array.isArray(errorData.detail)
      ? errorData.detail.map(item => item.msg).join(', ')
      : errorData.detail || 'Something went wrong.'

    throw new Error(message)
  }

  if (response.status === 204) return null

  return response.json()
}

function App() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [patients, setPatients] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [showModal, setShowModal] = useState(false)
  
  

  const [search, setSearch] = useState('')
  const [wardFilter, setWardFilter] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [doctorFilter, setDoctorFilter] = useState('')

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Fetch patients from the database
  async function fetchPatients() {
    try {
      const data = await apiRequest('/patients')
      setPatients(data.map(fromApiPatient))
      setError('')
    } catch (err) {
      setError(`Unable to load patients: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  // Load patients when the dashboard opens
  useEffect(() => {
    fetchPatients()
  }, [])

  // Dashboard statistics
  const admitted = patients.filter(
    p => p.status === 'Admitted'
  ).length

  const discharged = patients.filter(
    p => p.status === 'Discharged'
  ).length

  const totalDepartments = new Set(
    patients.map(p => p.department)
  ).size


// Ward-wise patient distribution
const wardStats = wards.map(ward => ({
  name: ward,
  count: patients.filter(p => p.ward === ward).length,
}))


const maxWardPatients = Math.max(
  ...wardStats.map(item => item.count),
  1
)


  // Search and filters
  const filteredPatients = useMemo(() => {
    return patients.filter(patient =>
      patient.name.toLowerCase().includes(search.toLowerCase()) &&
      (!wardFilter || patient.ward === wardFilter) &&
      (!departmentFilter || patient.department === departmentFilter) &&
      (!doctorFilter || patient.doctor === doctorFilter)
    )
  }, [
    patients,
    search,
    wardFilter,
    departmentFilter,
    doctorFilter,
  ])

  function openAddModal() {
    setForm({ ...emptyForm })
    setEditingId(null)
    setError('')
    setShowModal(true)
  }

  function openEditModal(patient) {
    setForm({
      ...patient,
      age: String(patient.age),
    })
    setEditingId(patient.id)
    setError('')
    setShowModal(true)
  }

  function closeModal() {
    setShowModal(false)
    setForm({ ...emptyForm })
    setEditingId(null)
    setError('')
  }

  function handleChange(event) {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))

    setError('')
  }

  // Add or update patient
  async function handleSubmit(event) {
    event.preventDefault()

    if (!/^[A-Za-z ]+$/.test(form.name.trim())) {
      setError('Name is required and must contain letters only.')
      return
    }

    const age = Number(form.age)

    if (
      form.age === '' ||
      !Number.isInteger(age) ||
      age < 0 ||
      age > 120
    ) {
      setError('Age must be a whole number between 0 and 120.')
      return
    }

    if (
      !form.gender ||
      !form.ward ||
      !form.department ||
      !form.doctor
    ) {
      setError('Please complete all required selection fields.')
      return
    }

    if (!form.admissionDate || form.admissionDate > today) {
      setError('Admission date cannot be in the future.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload = toApiPatient(form)

      if (editingId !== null) {
        // Update existing patient
        await apiRequest(`/patients/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        // Create new patient
        await apiRequest('/patients', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      await fetchPatients()
      closeModal()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // Delete patient from database
  async function deletePatient(id) {
    if (!window.confirm('Are you sure you want to delete this patient?')) {
      return
    }

    try {
      await apiRequest(`/patients/${id}`, {
        method: 'DELETE',
      })

      await fetchPatients()
    } catch (err) {
      alert(`Delete failed: ${err.message}`)
    }
  }

  // Discharge patient through backend
  async function dischargePatient(id) {
    if (!window.confirm('Discharge this patient?')) return

    try {
      await apiRequest(`/patients/${id}/discharge`, {
        method: 'PATCH',
      })

      await fetchPatients()
    } catch (err) {
      alert(`Discharge failed: ${err.message}`)
    }
  }

  function clearFilters() {
    setSearch('')
    setWardFilter('')
    setDepartmentFilter('')
    setDoctorFilter('')
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">✚</div>
          <div>
            <h2>MediCare</h2>
            <span>Hospital Management</span>
          </div>
        </div>

        <div
  className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
  onClick={() => {
    setActiveTab('dashboard')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }}
>
  ▦ <span>Dashboard</span>
</div>

<div
  className={`nav-item ${activeTab === 'patients' ? 'active' : ''}`}
  onClick={() => {
    setActiveTab('patients')
    const target = document.getElementById('patient-records')
if (target) {
  const start = window.scrollY
  const end = target.getBoundingClientRect().top + window.scrollY
  const distance = end - start
  const duration = 1000
  let startTime = null

  function animateScroll(timestamp) {
    if (!startTime) startTime = timestamp
    const progress = Math.min((timestamp - startTime) / duration, 1)
    const eased = progress * (2 - progress)

    window.scrollTo(0, start + distance * eased)

    if (progress < 1) {
      requestAnimationFrame(animateScroll)
    }
  }

  requestAnimationFrame(animateScroll)
}
  }}
>
  ♙ <span>Patients</span>
</div>

        <div className="nav-label">MANAGEMENT</div>
        

        <div className="sidebar-bottom">
          <div className="admin-avatar">A</div>
          <div>
            <strong>Hospital Admin</strong>
            <span>Administrator</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Pages / Dashboard</span>
            <h1>Patient Dashboard</h1>
          </div>

          <div className="topbar-right">
            <span className="today-label">● System Online</span>
            <div className="profile-avatar">A</div>
          </div>
        </header>

        <section className="welcome-section">
          <div>
            <h2>Welcome back, Admin 👋</h2>
            <p>Here's what's happening in your hospital today.</p>
          </div>

          <button className="primary-btn" onClick={openAddModal}>
            + Add New Patient
          </button>
        </section>

        {error && !showModal && (
          <p className="form-error">{error}</p>
        )}

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon blue">♙</div>
            <p>Total Patients</p>
            <h2>{patients.length}</h2>
            <span>All registered patients</span>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">✚</div>
            <p>Currently Admitted</p>
            <h2>{admitted}</h2>
            <span>Active admissions</span>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">✓</div>
            <p>Discharged Patients</p>
            <h2>{discharged}</h2>
            <span>Completed admissions</span>
          </div>

          <div className="stat-card">
            <div className="stat-icon purple">▦</div>
            <p>Departments</p>
            <h2>{totalDepartments}</h2>
            <span>Departments with patients</span>
          </div>
        </section>
    

{/* Patient Analytics */}
<section className="analytics-grid" style={{ gridTemplateColumns: '1fr' }}>
  <div className="analytics-card">
    <div className="analytics-heading">
      <div>
        <h2>Ward Distribution</h2>
        <p>Patients by ward</p>
      </div>
      <span className="analytics-icon">▦</span>
    </div>

    <div className="ward-chart">
      {wardStats.map(item => (
  <div className="ward-row" key={item.name}>
    <div className="ward-info">
      <span>{item.name}</span>
      <strong>{item.count}</strong>
    </div>

    <div className="ward-track">
      <div
        className="ward-fill"
        style={{
          width: `${(item.count / maxWardPatients) * 100}%`
        }}
      />
    </div>
  </div>
))}
    </div>
  </div>
</section>

        
        <section className="patients-section" id="patient-records">
          <div className="section-heading">
            <div>
              <h2>Patient Records</h2>
              <p>Manage and monitor all admitted patients.</p>
            </div>

            <span className="record-count">
              {filteredPatients.length} Records
            </span>
          </div>

          <div className="filters">
            <input
              className="search-input"
              type="search"
              placeholder="⌕  Search patient name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <select
              value={wardFilter}
              onChange={e => setWardFilter(e.target.value)}
            >
              <option value="">All Wards</option>
              {wards.map(w => <option key={w}>{w}</option>)}
            </select>

            <select
              value={departmentFilter}
              onChange={e => setDepartmentFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map(d => <option key={d}>{d}</option>)}
            </select>

            <select
              value={doctorFilter}
              onChange={e => setDoctorFilter(e.target.value)}
            >
              <option value="">All Doctors</option>
              {doctors.map(d => <option key={d}>{d}</option>)}
            </select>

            <button className="clear-btn" onClick={clearFilters}>
              Clear
            </button>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>PATIENT NAME</th>
                  <th>AGE / GENDER</th>
                  <th>WARD</th>
                  <th>DEPARTMENT</th>
                  <th>DOCTOR</th>
                  <th>ADMISSION DATE</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="8" className="empty-state">
                      Loading patient records...
                    </td>
                  </tr>
                ) : filteredPatients.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="empty-state">
                      <div>♙</div>
                      <strong>No patients found</strong>
                      <p>Add a patient or change your search filters.</p>
                    </td>
                  </tr>
                ) : (
                  filteredPatients.map(patient => (
                    <tr key={patient.id}>
                      <td><strong>{patient.name}</strong></td>
                      <td>{patient.age} / {patient.gender}</td>
                      <td>{patient.ward}</td>
                      <td>{patient.department}</td>
                      <td>{patient.doctor}</td>
                      <td>{patient.admissionDate}</td>

                      <td>
                        <span className={`status ${patient.status.toLowerCase()}`}>
                          {patient.status}
                        </span>
                      </td>

                      <td>
                        <div className="actions">
                          <button
                            title="Edit"
                            onClick={() => openEditModal(patient)}
                          >
                            ✎
                          </button>

                          {patient.status === 'Admitted' && (
                            <button
                              title="Discharge"
                              onClick={() => dischargePatient(patient.id)}
                            >
                              ✓
                            </button>
                          )}

                          <button
                            title="Delete"
                            onClick={() => deletePatient(patient.id)}
                          >
                            ⌫
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="footer">
          Patient Admission Management System <span>© 2026</span>
        </footer>
      </main>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>
                  {editingId !== null ? 'Edit Patient' : 'Add New Patient'}
                </h2>
                <p>Enter the patient information below.</p>
              </div>

              <button className="close-btn" onClick={closeModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <label>
                  Patient Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Enter full name"
                    required
                  />
                </label>

                <label>
                  Age *
                  <input
                    name="age"
                    type="number"
                    min="0"
                    max="120"
                    value={form.age}
                    onChange={handleChange}
                    placeholder="Enter age"
                    required
                  />
                </label>

                <label>
                  Gender *
                  <select
                    name="gender"
                    value={form.gender}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select gender</option>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </label>

                <label>
                  Ward *
                  <select
                    name="ward"
                    value={form.ward}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select ward</option>
                    {wards.map(w => <option key={w}>{w}</option>)}
                  </select>
                </label>

                <label>
                  Department *
                  <select
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select department</option>
                    {departments.map(d => <option key={d}>{d}</option>)}
                  </select>
                </label>

                <label>
                  Doctor *
                  <select
                    name="doctor"
                    value={form.doctor}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select doctor</option>
                    {doctors.map(d => <option key={d}>{d}</option>)}
                  </select>
                </label>

                <label>
                  Admission Date *
                  <input
                    name="admissionDate"
                    type="date"
                    max={today}
                    value={form.admissionDate}
                    onChange={handleChange}
                    required
                  />
                </label>

                <label>
                  Status *
                  <select
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    required
                  >
                    <option>Admitted</option>
                    <option>Discharged</option>
                  </select>
                </label>
              </div>

              {error && <p className="form-error">{error}</p>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingId !== null
                      ? 'Save Changes'
                      : 'Add Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
