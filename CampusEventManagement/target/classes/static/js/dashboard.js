// Global variables
let currentUser = null;
let myEvents = [];

// API Base URL
const API_BASE = 'http://localhost:8087/api';

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeDashboard();
});

// Initialize Dashboard
function initializeDashboard() {
    // Check authentication
    const userData = localStorage.getItem('currentUser');
    if (!userData) {
        window.location.href = '/';
        return;
    }
    
    currentUser = JSON.parse(userData);
    
    // Check if user has access to dashboard
    if (currentUser.role !== 'ORGANIZER' && currentUser.role !== 'ADMIN') {
        alert('Access denied. Only organizers and admins can access the dashboard.');
        window.location.href = '/';
        return;
    }
    
    updateDashboardHeader();
    updateNavigation();
    setupEventListeners();
    loadMyEvents();
    loadProfile();
    
    // Hide registrations tab for students
    if (currentUser.role === 'STUDENT') {
        document.getElementById('registrationsTab').style.display = 'none';
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Create event form
    document.getElementById('createEventForm').addEventListener('submit', handleCreateEvent);
    
    // Edit event form
    document.getElementById('editEventForm').addEventListener('submit', handleEditEvent);
    
    // Modal close events
    window.addEventListener('click', function(event) {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    });
}

// Dashboard Navigation
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.dashboard-section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from all nav buttons
    document.querySelectorAll('.dashboard-nav button').forEach(button => {
        button.classList.remove('active');
    });
    
    // Show selected section
    document.getElementById(sectionName + 'Section').classList.add('active');
    
    // Add active class to clicked button
    event.target.classList.add('active');
    
    // Load section-specific data
    switch(sectionName) {
        case 'events':
            loadMyEvents();
            break;
        case 'registrations':
            loadRegistrations();
            break;
        case 'profile':
            loadProfile();
            break;
    }
}

// Event Management Functions
async function loadMyEvents() {
    try {
        showLoading('myEventsGrid');
        
        const response = await fetch(`${API_BASE}/events`);
        if (response.ok) {
            const allEvents = await response.json();
            // Filter events by organizer if not admin
            myEvents = currentUser.role === 'ADMIN' ? 
                      allEvents : 
                      allEvents.filter(event => event.organizer && event.organizer.id === currentUser.id);
            
            displayMyEvents(myEvents);
        } else {
            showAlert('Failed to load events', 'error');
        }
    } catch (error) {
        showAlert('Network error while loading events', 'error');
    }
}

function displayMyEvents(events) {
    const eventsGrid = document.getElementById('myEventsGrid');
    
    if (events.length === 0) {
        eventsGrid.innerHTML = `
            <div class="no-events">
                <i class="fas fa-calendar-plus"></i>
                <h3>No Events Yet</h3>
                <p>Create your first event to get started!</p>
                <button class="btn-primary" onclick="showSection('create')">Create Event</button>
            </div>
        `;
        return;
    }
    
    eventsGrid.innerHTML = events.map(event => `
        <div class="event-card dashboard-event-card">
            <div class="event-header">
                <div class="event-title">${event.title}</div>
                <div class="event-date">
                    <i class="fas fa-calendar"></i>
                    ${formatDateTime(event.dateTime)}
                </div>
            </div>
            <div class="event-body">
                <div class="event-description">
                    ${event.description || 'No description available'}
                </div>
                <div class="event-details">
                    <div class="event-venue">
                        <i class="fas fa-map-marker-alt"></i>
                        ${event.venue}
                    </div>
                    ${event.coordinator ? `
                        <div class="event-coordinator">
                            <i class="fas fa-user"></i>
                            ${event.coordinator}
                        </div>
                    ` : ''}
                </div>
                <div class="event-actions">
                    <button class="btn-primary btn-sm" onclick="editEvent(${event.id})">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn-secondary btn-sm" onclick="viewRegistrations(${event.id})">
                        <i class="fas fa-users"></i> Registrations
                    </button>
                    <button class="btn-danger btn-sm" onclick="deleteEvent(${event.id})">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

async function handleCreateEvent(e) {
    e.preventDefault();
    
    const eventData = {
        title: document.getElementById('eventTitle').value,
        description: document.getElementById('eventDescription').value,
        venue: document.getElementById('eventVenue').value,
        dateTime: document.getElementById('eventDateTime').value,
        coordinator: document.getElementById('eventCoordinator').value
    };
    
    try {
        const response = await fetch(`${API_BASE}/events?organizerId=${currentUser.id}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(eventData)
        });
        
        if (response.ok) {
            showAlert('Event created successfully!', 'success');
            document.getElementById('createEventForm').reset();
            loadMyEvents();
            showSection('events');
        } else {
            const error = await response.text();
            showAlert(error || 'Failed to create event', 'error');
        }
    } catch (error) {
        showAlert('Network error while creating event', 'error');
    }
}

async function editEvent(eventId) {
    try {
        const response = await fetch(`${API_BASE}/events/${eventId}`);
        if (response.ok) {
            const event = await response.json();
            populateEditForm(event);
            document.getElementById('editEventModal').style.display = 'block';
        } else {
            showAlert('Failed to load event details', 'error');
        }
    } catch (error) {
        showAlert('Network error while loading event', 'error');
    }
}

function populateEditForm(event) {
    document.getElementById('editEventId').value = event.id;
    document.getElementById('editEventTitle').value = event.title;
    document.getElementById('editEventDescription').value = event.description || '';
    document.getElementById('editEventVenue').value = event.venue;
    document.getElementById('editEventDateTime').value = event.dateTime ? 
        new Date(event.dateTime).toISOString().slice(0, 16) : '';
    document.getElementById('editEventCoordinator').value = event.coordinator || '';
}

async function handleEditEvent(e) {
    e.preventDefault();
    
    const eventId = document.getElementById('editEventId').value;
    const eventData = {
        title: document.getElementById('editEventTitle').value,
        description: document.getElementById('editEventDescription').value,
        venue: document.getElementById('editEventVenue').value,
        dateTime: document.getElementById('editEventDateTime').value,
        coordinator: document.getElementById('editEventCoordinator').value
    };
    
    try {
        const response = await fetch(`${API_BASE}/events/${eventId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(eventData)
        });
        
        if (response.ok) {
            showAlert('Event updated successfully!', 'success');
            closeModal('editEventModal');
            loadMyEvents();
        } else {
            const error = await response.text();
            showAlert(error || 'Failed to update event', 'error');
        }
    } catch (error) {
        showAlert('Network error while updating event', 'error');
    }
}

async function deleteEvent(eventId) {
    if (!confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/events/${eventId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showAlert('Event deleted successfully!', 'success');
            loadMyEvents();
        } else {
            const error = await response.text();
            showAlert(error || 'Failed to delete event', 'error');
        }
    } catch (error) {
        showAlert('Network error while deleting event', 'error');
    }
}

async function viewRegistrations(eventId) {
    try {
        const response = await fetch(`${API_BASE}/registrations/event/${eventId}`);
        if (response.ok) {
            const registrations = await response.json();
            displayRegistrationsModal(registrations, eventId);
        } else {
            showAlert('Failed to load registrations', 'error');
        }
    } catch (error) {
        showAlert('Network error while loading registrations', 'error');
    }
}

function displayRegistrationsModal(registrations, eventId) {
    const event = myEvents.find(e => e.id == eventId);
    const modalContent = `
        <div class="modal" id="registrationsModal" style="display: block;">
            <div class="modal-content">
                <span class="close" onclick="closeModal('registrationsModal')">&times;</span>
                <h2>Registrations for "${event ? event.title : 'Event'}"</h2>
                <div class="registrations-list">
                    ${registrations.length === 0 ? 
                        '<p class="no-registrations">No registrations yet.</p>' :
                        registrations.map(reg => `
                            <div class="registration-item">
                                <div class="student-info">
                                    <i class="fas fa-user"></i>
                                    <span>${reg.student.name}</span>
                                    <small>${reg.student.email}</small>
                                </div>
                                <div class="registration-date">
                                    <i class="fas fa-calendar"></i>
                                    ${formatDateTime(reg.registrationDate)}
                                </div>
                            </div>
                        `).join('')
                    }
                </div>
                <div class="modal-footer">
                    <p><strong>Total Registrations:</strong> ${registrations.length}</p>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalContent);
}

async function loadRegistrations() {
    if (currentUser.role === 'STUDENT') {
        await loadStudentRegistrations();
    } else {
        await loadOrganizerRegistrations();
    }
}

async function loadStudentRegistrations() {
    try {
        showLoading('registrationsList');
        
        const response = await fetch(`${API_BASE}/registrations/student/${currentUser.id}`);
        if (response.ok) {
            const registrations = await response.json();
            displayStudentRegistrations(registrations);
        } else {
            showAlert('Failed to load registrations', 'error');
        }
    } catch (error) {
        showAlert('Network error while loading registrations', 'error');
    }
}

async function loadOrganizerRegistrations() {
    try {
        showLoading('registrationsList');
        
        // Load all registrations for organizer's events
        const allRegistrations = [];
        for (const event of myEvents) {
            const response = await fetch(`${API_BASE}/registrations/event/${event.id}`);
            if (response.ok) {
                const eventRegistrations = await response.json();
                allRegistrations.push(...eventRegistrations.map(reg => ({...reg, eventTitle: event.title})));
            }
        }
        
        displayOrganizerRegistrations(allRegistrations);
    } catch (error) {
        showAlert('Network error while loading registrations', 'error');
    }
}

function displayStudentRegistrations(registrations) {
    const registrationsList = document.getElementById('registrationsList');
    
    if (registrations.length === 0) {
        registrationsList.innerHTML = `
            <div class="no-registrations">
                <i class="fas fa-calendar-times"></i>
                <h3>No Registrations</h3>
                <p>You haven't registered for any events yet.</p>
                <a href="/" class="btn-primary">Browse Events</a>
            </div>
        `;
        return;
    }
    
    registrationsList.innerHTML = registrations.map(reg => `
        <div class="registration-card">
            <div class="registration-header">
                <h3>${reg.event.title}</h3>
                <span class="registration-status">${reg.status || 'Registered'}</span>
            </div>
            <div class="registration-details">
                <div class="detail-item">
                    <i class="fas fa-calendar"></i>
                    <span>${formatDateTime(reg.event.dateTime)}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-map-marker-alt"></i>
                    <span>${reg.event.venue}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-clock"></i>
                    <span>Registered: ${formatDateTime(reg.registrationDate)}</span>
                </div>
            </div>
        </div>
    `).join('');
}

function displayOrganizerRegistrations(registrations) {
    const registrationsList = document.getElementById('registrationsList');
    
    if (registrations.length === 0) {
        registrationsList.innerHTML = `
            <div class="no-registrations">
                <i class="fas fa-users"></i>
                <h3>No Registrations</h3>
                <p>No one has registered for your events yet.</p>
            </div>
        `;
        return;
    }
    
    // Group registrations by event
    const groupedRegistrations = registrations.reduce((acc, reg) => {
        const eventTitle = reg.eventTitle;
        if (!acc[eventTitle]) {
            acc[eventTitle] = [];
        }
        acc[eventTitle].push(reg);
        return acc;
    }, {});
    
    registrationsList.innerHTML = Object.entries(groupedRegistrations).map(([eventTitle, regs]) => `
        <div class="event-registrations">
            <h3>${eventTitle} (${regs.length} registrations)</h3>
            <div class="registrations-grid">
                ${regs.map(reg => `
                    <div class="registration-item">
                        <div class="student-info">
                            <i class="fas fa-user"></i>
                            <div>
                                <strong>${reg.student.name}</strong>
                                <small>${reg.student.email}</small>
                            </div>
                        </div>
                        <div class="registration-date">
                            <i class="fas fa-calendar"></i>
                            ${formatDateTime(reg.registrationDate)}
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function loadProfile() {
    const profileDetails = document.getElementById('profileDetails');
    profileDetails.innerHTML = `
        <div class="profile-field">
            <label>Name:</label>
            <span>${currentUser.name}</span>
        </div>
        <div class="profile-field">
            <label>Email:</label>
            <span>${currentUser.email}</span>
        </div>
        <div class="profile-field">
            <label>Role:</label>
            <span class="role-badge role-${currentUser.role.toLowerCase()}">${currentUser.role}</span>
        </div>
        <div class="profile-field">
            <label>Member Since:</label>
            <span>${new Date().getFullYear()}</span>
        </div>
    `;
}

// UI Helper Functions
function updateDashboardHeader() {
    document.getElementById('dashboardTitle').textContent = `Welcome, ${currentUser.name}`;
    document.getElementById('dashboardSubtitle').textContent = 
        currentUser.role === 'ADMIN' ? 'Manage all campus events' : 'Manage your events and activities';
}

function updateNavigation() {
    const navAuth = document.getElementById('navAuth');
    navAuth.innerHTML = `
        <span class="user-welcome">Welcome, ${currentUser.name}</span>
        <button class="btn-secondary" onclick="logout()">Logout</button>
    `;
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = '/';
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.remove();
    }
}

function showLoading(containerId) {
    const container = document.getElementById(containerId);
    container.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
        </div>
    `;
}

function showAlert(message, type) {
    // Remove existing alerts
    const existingAlert = document.querySelector('.alert');
    if (existingAlert) {
        existingAlert.remove();
    }
    
    // Create new alert
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    
    // Insert at top of main content
    const main = document.querySelector('main');
    main.insertBefore(alert, main.firstChild);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (alert.parentNode) {
            alert.remove();
        }
    }, 5000);
}

function formatDateTime(dateTimeString) {
    if (!dateTimeString) return 'TBD';
    
    const date = new Date(dateTimeString);
    const options = {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    
    return date.toLocaleDateString('en-US', options);
}

// Add additional CSS for dashboard-specific styles
const dashboardStyles = `
    .dashboard-event-card .event-actions {
        flex-wrap: wrap;
        gap: 0.5rem;
    }
    
    .btn-sm {
        padding: 6px 12px;
        font-size: 0.875rem;
    }
    
    .btn-danger {
        background: #dc3545;
        color: white;
        border: none;
        border-radius: 20px;
        cursor: pointer;
        font-weight: 500;
        transition: background 0.3s ease;
    }
    
    .btn-danger:hover {
        background: #c82333;
    }
    
    .event-form {
        max-width: 800px;
        margin: 0 auto;
    }
    
    .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
        margin-bottom: 1rem;
    }
    
    .event-form textarea {
        width: 100%;
        padding: 12px 16px;
        border: 2px solid #e9ecef;
        border-radius: 8px;
        font-size: 1rem;
        outline: none;
        transition: border-color 0.3s ease;
        font-family: inherit;
        resize: vertical;
    }
    
    .event-form textarea:focus {
        border-color: #667eea;
    }
    
    .no-events {
        text-align: center;
        padding: 4rem 2rem;
        color: #666;
    }
    
    .no-events i {
        font-size: 4rem;
        color: #667eea;
        margin-bottom: 1rem;
    }
    
    .no-events h3 {
        margin-bottom: 1rem;
        color: #333;
    }
    
    .registration-card {
        background: white;
        border-radius: 10px;
        padding: 1.5rem;
        margin-bottom: 1rem;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    
    .registration-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
    }
    
    .registration-status {
        background: #28a745;
        color: white;
        padding: 4px 12px;
        border-radius: 15px;
        font-size: 0.875rem;
        font-weight: 500;
    }
    
    .registration-details {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }
    
    .detail-item {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        color: #666;
    }
    
    .detail-item i {
        width: 16px;
        color: #667eea;
    }
    
    .event-registrations {
        margin-bottom: 2rem;
        background: white;
        border-radius: 10px;
        padding: 1.5rem;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    
    .event-registrations h3 {
        margin-bottom: 1rem;
        color: #333;
        border-bottom: 2px solid #667eea;
        padding-bottom: 0.5rem;
    }
    
    .registrations-grid {
        display: grid;
        gap: 1rem;
    }
    
    .registration-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 1rem;
        background: #f8f9fa;
        border-radius: 8px;
    }
    
    .student-info {
        display: flex;
        align-items: center;
        gap: 1rem;
    }
    
    .student-info div {
        display: flex;
        flex-direction: column;
    }
    
    .student-info small {
        color: #666;
        font-size: 0.875rem;
    }
    
    .profile-card {
        background: white;
        border-radius: 15px;
        padding: 2rem;
        box-shadow: 0 5px 15px rgba(0,0,0,0.1);
        max-width: 500px;
        margin: 0 auto;
    }
    
    .profile-avatar {
        text-align: center;
        margin-bottom: 2rem;
    }
    
    .profile-avatar i {
        font-size: 5rem;
        color: #667eea;
    }
    
    .profile-field {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 1rem 0;
        border-bottom: 1px solid #e9ecef;
    }
    
    .profile-field:last-child {
        border-bottom: none;
    }
    
    .profile-field label {
        font-weight: 600;
        color: #333;
    }
    
    .role-badge {
        padding: 4px 12px;
        border-radius: 15px;
        font-size: 0.875rem;
        font-weight: 500;
        text-transform: uppercase;
    }
    
    .role-student {
        background: #e3f2fd;
        color: #1976d2;
    }
    
    .role-organizer {
        background: #f3e5f5;
        color: #7b1fa2;
    }
    
    .role-admin {
        background: #ffebee;
        color: #d32f2f;
    }
    
    .no-registrations {
        text-align: center;
        padding: 3rem;
        color: #666;
    }
    
    .no-registrations i {
        font-size: 3rem;
        color: #667eea;
        margin-bottom: 1rem;
    }
    
    .no-registrations h3 {
        margin-bottom: 1rem;
        color: #333;
    }
    
    @media (max-width: 768px) {
        .form-row {
            grid-template-columns: 1fr;
        }
        
        .registration-item {
            flex-direction: column;
            align-items: flex-start;
            gap: 1rem;
        }
        
        .dashboard-event-card .event-actions {
            flex-direction: column;
        }
        
        .dashboard-event-card .event-actions button {
            width: 100%;
        }
    }
`;

// Inject dashboard styles
const styleSheet = document.createElement('style');
styleSheet.textContent = dashboardStyles;
document.head.appendChild(styleSheet);