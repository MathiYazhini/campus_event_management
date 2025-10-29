// Global variables
let currentUser = null;
let allEvents = [];

// API Base URL
const API_BASE = 'http://localhost:8087/api';

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    loadEvents();
    setupEventListeners();
});

// Initialize Application
function initializeApp() {
    // Check if user is logged in
    const userData = localStorage.getItem('currentUser');
    if (userData) {
        currentUser = JSON.parse(userData);
        updateNavigation();
    }
    
    // Setup smooth scrolling
    setupSmoothScrolling();
    
    // Setup mobile menu
    setupMobileMenu();
}

// Setup Event Listeners
function setupEventListeners() {
    // Login form
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    
    // Register form
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
    
    // Search and filter
    document.getElementById('searchEvents').addEventListener('input', filterEvents);
    document.getElementById('filterCategory').addEventListener('change', filterEvents);
    
    // Modal close events
    window.addEventListener('click', function(event) {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    });
}

// Setup Smooth Scrolling
function setupSmoothScrolling() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

// Setup Mobile Menu
function setupMobileMenu() {
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.getElementById('navMenu');
    
    hamburger.addEventListener('click', function() {
        navMenu.classList.toggle('active');
    });
}

// Authentication Functions
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        const response = await fetch(`${API_BASE}/users/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email, password })
        });
        
        if (response.ok) {
            const userData = await response.json();
            currentUser = userData;
            localStorage.setItem('currentUser', JSON.stringify(userData));
            
            closeModal('loginModal');
            updateNavigation();
            showAlert('Login successful!', 'success');
            
            // Redirect to dashboard if needed
            if (userData.role === 'ORGANIZER' || userData.role === 'ADMIN') {
                window.location.href = '/dashboard.html';
            }
        } else {
            const error = await response.text();
            showAlert(error || 'Login failed', 'error');
        }
    } catch (error) {
        showAlert('Network error. Please try again.', 'error');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    
    const name = document.getElementById('registerName').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const role = document.getElementById('registerRole').value;
    
    try {
        const response = await fetch(`${API_BASE}/users/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ name, email, password, role })
        });
        
        if (response.ok) {
            const userData = await response.json();
            closeModal('registerModal');
            showAlert('Registration successful! Please login.', 'success');
            showLogin();
        } else {
            const error = await response.text();
            showAlert(error || 'Registration failed', 'error');
        }
    } catch (error) {
        showAlert('Network error. Please try again.', 'error');
    }
}

function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    updateNavigation();
    showAlert('Logged out successfully', 'info');
    window.location.href = '/';
}

// Event Management Functions
async function loadEvents() {
    try {
        showLoading('eventsGrid');
        
        const response = await fetch(`${API_BASE}/events`);
        if (response.ok) {
            allEvents = await response.json();
            displayEvents(allEvents);
        } else {
            showAlert('Failed to load events', 'error');
        }
    } catch (error) {
        showAlert('Network error while loading events', 'error');
    }
}

function displayEvents(events) {
    const eventsGrid = document.getElementById('eventsGrid');
    
    if (events.length === 0) {
        eventsGrid.innerHTML = '<div class="no-events"><p>No events found</p></div>';
        return;
    }
    
    eventsGrid.innerHTML = events.map(event => `
        <div class="event-card" onclick="showEventDetails(${event.id})">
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
                    ${currentUser && currentUser.role === 'STUDENT' ? 
                        `<button class="btn-register" onclick="registerForEvent(${event.id}, event)">Register</button>` : 
                        ''
                    }
                    <button class="btn-details" onclick="showEventDetails(${event.id})">Details</button>
                </div>
            </div>
        </div>
    `).join('');
}

async function registerForEvent(eventId, event) {
    event.stopPropagation();
    
    if (!currentUser) {
        showAlert('Please login to register for events', 'error');
        showLogin();
        return;
    }
    
    if (currentUser.role !== 'STUDENT') {
        showAlert('Only students can register for events', 'error');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/registrations?eventId=${eventId}&studentId=${currentUser.id}`, {
            method: 'POST'
        });
        
        if (response.ok) {
            showAlert('Successfully registered for the event!', 'success');
        } else {
            const error = await response.text();
            showAlert(error || 'Registration failed', 'error');
        }
    } catch (error) {
        showAlert('Network error during registration', 'error');
    }
}

async function showEventDetails(eventId) {
    try {
        const response = await fetch(`${API_BASE}/events/${eventId}`);
        if (response.ok) {
            const event = await response.json();
            displayEventModal(event);
        } else {
            showAlert('Failed to load event details', 'error');
        }
    } catch (error) {
        showAlert('Network error while loading event details', 'error');
    }
}

function displayEventModal(event) {
    const eventDetails = document.getElementById('eventDetails');
    eventDetails.innerHTML = `
        <h2>${event.title}</h2>
        <div class="event-modal-content">
            <div class="event-info">
                <div class="info-item">
                    <i class="fas fa-calendar"></i>
                    <span><strong>Date & Time:</strong> ${formatDateTime(event.dateTime)}</span>
                </div>
                <div class="info-item">
                    <i class="fas fa-map-marker-alt"></i>
                    <span><strong>Venue:</strong> ${event.venue}</span>
                </div>
                ${event.coordinator ? `
                    <div class="info-item">
                        <i class="fas fa-user"></i>
                        <span><strong>Coordinator:</strong> ${event.coordinator}</span>
                    </div>
                ` : ''}
            </div>
            <div class="event-description-full">
                <h3>Description</h3>
                <p>${event.description || 'No description available'}</p>
            </div>
            ${currentUser && currentUser.role === 'STUDENT' ? `
                <div class="event-modal-actions">
                    <button class="btn-primary" onclick="registerForEvent(${event.id}, event)">Register for Event</button>
                </div>
            ` : ''}
        </div>
    `;
    
    document.getElementById('eventModal').style.display = 'block';
}

// Filter and Search Functions
function filterEvents() {
    const searchTerm = document.getElementById('searchEvents').value.toLowerCase();
    const categoryFilter = document.getElementById('filterCategory').value.toLowerCase();
    
    let filteredEvents = allEvents.filter(event => {
        const matchesSearch = event.title.toLowerCase().includes(searchTerm) ||
                            (event.description && event.description.toLowerCase().includes(searchTerm)) ||
                            event.venue.toLowerCase().includes(searchTerm);
        
        const matchesCategory = !categoryFilter || 
                              event.title.toLowerCase().includes(categoryFilter) ||
                              (event.description && event.description.toLowerCase().includes(categoryFilter));
        
        return matchesSearch && matchesCategory;
    });
    
    displayEvents(filteredEvents);
}

// UI Helper Functions
function showLogin() {
    document.getElementById('loginModal').style.display = 'block';
}

function showRegister() {
    document.getElementById('registerModal').style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function switchToRegister() {
    closeModal('loginModal');
    showRegister();
}

function switchToLogin() {
    closeModal('registerModal');
    showLogin();
}

function updateNavigation() {
    const navAuth = document.querySelector('.nav-auth');
    
    if (currentUser) {
        navAuth.innerHTML = `
            <span class="user-welcome">Welcome, ${currentUser.name}</span>
            ${currentUser.role === 'ORGANIZER' || currentUser.role === 'ADMIN' ? 
                '<a href="/dashboard.html" class="btn-secondary">Dashboard</a>' : ''
            }
            <button class="btn-secondary" onclick="logout()">Logout</button>
        `;
    } else {
        navAuth.innerHTML = `
            <button class="btn-secondary" onclick="showLogin()">Login</button>
            <button class="btn-primary" onclick="showRegister()">Register</button>
        `;
    }
}

function scrollToEvents() {
    document.getElementById('events').scrollIntoView({
        behavior: 'smooth'
    });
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

// Add CSS for event modal content
const modalStyles = `
    .event-modal-content {
        padding: 1rem 0;
    }
    
    .event-info {
        margin-bottom: 2rem;
    }
    
    .info-item {
        display: flex;
        align-items: center;
        gap: 1rem;
        margin-bottom: 1rem;
        padding: 0.5rem;
        background: #f8f9fa;
        border-radius: 8px;
    }
    
    .info-item i {
        color: #667eea;
        width: 20px;
    }
    
    .event-description-full {
        margin-bottom: 2rem;
    }
    
    .event-description-full h3 {
        margin-bottom: 1rem;
        color: #333;
    }
    
    .event-description-full p {
        line-height: 1.6;
        color: #666;
    }
    
    .event-modal-actions {
        text-align: center;
        padding-top: 1rem;
        border-top: 1px solid #e9ecef;
    }
    
    .user-welcome {
        color: white;
        font-weight: 500;
        margin-right: 1rem;
    }
    
    .no-events {
        text-align: center;
        padding: 3rem;
        color: #666;
        font-size: 1.1rem;
    }
`;

// Inject modal styles
const styleSheet = document.createElement('style');
styleSheet.textContent = modalStyles;
document.head.appendChild(styleSheet);