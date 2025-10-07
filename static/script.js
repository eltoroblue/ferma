document.addEventListener('DOMContentLoaded', () => {

    const createTableForm = document.getElementById('create-table-form');
    const addColumnBtn = document.getElementById('add-column-btn');
    const columnsContainer = document.getElementById('columns-container');
    const deleteTableForm = document.getElementById('delete-table-form');
    const addDataForm = document.getElementById('add-data-form');
    const searchForm = document.getElementById('search-form');
    const resultsOutput = document.getElementById('results-output');

    // --- UTILITY FUNCTIONS ---

    /**
     * Shows a notification message at the bottom of the screen.
     * @param {string} message The message to display.
     * @param {boolean} isError If true, displays the message with an error style.
     */
    function showSnackbar(message, isError = false) {
        const snackbar = document.getElementById('snackbar');
        snackbar.textContent = message;
        snackbar.className = 'show';
        if (isError) {
            snackbar.style.backgroundColor = '#ea4335';
        } else {
            snackbar.style.backgroundColor = '#333';
        }
        setTimeout(() => {
            snackbar.className = snackbar.className.replace('show', '');
        }, 3000);
    }

    /**
     * A helper function to make API requests.
     * @param {string} url The URL to fetch.
     * @param {object} options The options for the fetch request.
     * @returns {Promise<any>} The JSON response from the API.
     */
    async function apiRequest(url, options = {}) {
        try {
            const response = await fetch(url, options);
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
            }
            // Handle no-content responses for successful DELETE requests
            if (response.status === 204 || response.headers.get("content-length") === "0") {
                return null;
            }
            return await response.json();
        } catch (error) {
            console.error('API Request Error:', error);
            showSnackbar(error.message, true);
            throw error;
        }
    }


    // --- EVENT LISTENERS ---

    // Add new column fields dynamically
    addColumnBtn.addEventListener('click', () => {
        const newColumnEntry = document.createElement('div');
        newColumnEntry.className = 'column-entry';
        newColumnEntry.innerHTML = `
            <input type="text" class="column-name" placeholder="Column Name" required>
            <select class="column-type">
                <option value="integer">Integer</option>
                <option value="string">String</option>
                <option value="text" selected>Text</option>
            </select>
        `;
        // Add animation
        newColumnEntry.style.animation = 'fadeIn 0.3s ease-in-out';
        columnsContainer.appendChild(newColumnEntry);
    });

    // Handle Create Table form submission
    createTableForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const tableName = document.getElementById('table-name').value;
        const columnEntries = columnsContainer.querySelectorAll('.column-entry');

        const columns = Array.from(columnEntries).map(entry => {
            const name = entry.querySelector('.column-name').value;
            const type = entry.querySelector('.column-type').value;
            return { name, type };
        });

        if (!tableName || columns.some(c => !c.name)) {
            showSnackbar('Table name and all column names are required.', true);
            return;
        }

        const payload = {
            table_name: tableName,
            columns: columns
        };

        try {
            const data = await apiRequest('/tables/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (data) {
                showSnackbar(data.message);
                createTableForm.reset();
                // Remove extra column fields
                while (columnsContainer.children.length > 2) {
                    columnsContainer.removeChild(columnsContainer.lastChild);
                }
            }
        } catch (error) {
            // Snackbar is shown in apiRequest
        }
    });

    // Handle Delete Table form submission
    deleteTableForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const tableName = document.getElementById('delete-table-name').value;
        if (!tableName) {
            showSnackbar('Table name is required.', true);
            return;
        }

        if (!confirm(`Are you sure you want to delete the table "${tableName}"?`)) {
            return;
        }

        try {
            const data = await apiRequest(`/tables/${tableName}`, { method: 'DELETE' });
            if (data) {
                showSnackbar(data.message);
                deleteTableForm.reset();
            }
        } catch (error) {
             // Snackbar is shown in apiRequest
        }
    });

    // Handle Add Data form submission
    // NOTE: This is hardcoded to work with the `/items/` endpoint as an example.
    addDataForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const tableName = document.getElementById('data-table-name').value;
        const jsonData = document.getElementById('data-json').value;

        if (!tableName || !jsonData) {
            showSnackbar('Table name and JSON data are required.', true);
            return;
        }

        let payload;
        try {
            payload = JSON.parse(jsonData);
        } catch (error) {
            showSnackbar('Invalid JSON format.', true);
            return;
        }

        // Using /items/ as the example endpoint as requested
        const endpoint = `/items/`;

        try {
            const data = await apiRequest(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (data) {
                showSnackbar(`Data added successfully with ID: ${data.id}`);
                addDataForm.reset();
                // Trigger a search to show the new data
                document.getElementById('search-table-name').value = 'items';
                searchForm.dispatchEvent(new Event('submit'));
            }
        } catch (error) {
             // Snackbar is shown in apiRequest
        }
    });

    // Handle Search form submission
    // NOTE: This is hardcoded to work with the `/items/` endpoint.
    searchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const tableName = document.getElementById('search-table-name').value;
        if (!tableName) {
            showSnackbar('Table name is required.', true);
            return;
        }

        // Using /items/ as the example endpoint
        const endpoint = `/items/`;

        resultsOutput.textContent = 'Searching...';
        try {
            const data = await apiRequest(endpoint);
            if (data) {
                resultsOutput.textContent = JSON.stringify(data, null, 2);
            } else {
                 resultsOutput.textContent = 'No results found or table is empty.';
            }
        } catch (error) {
            resultsOutput.textContent = `Error: ${error.message}`;
        }
    });
});