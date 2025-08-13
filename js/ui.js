class UI {
    constructor() {
        // Caching DOM elements
        this.apiUrlInput = document.getElementById('api-url');
        this.apiKeyInput = document.getElementById('api-key');
        this.sourceTextInput = document.getElementById('source-text');
        this.translationPromptInput = document.getElementById('translation-prompt');
        this.reviewPromptInput = document.getElementById('review-prompt');
        this.modelSelectorsContainer = document.getElementById('model-selectors-container');
        this.promptVariablesContainer = document.getElementById('variables-inputs');
        this.reviewerModelSelect = document.getElementById('reviewer-model-select');
        this.translationResultsContainer = document.getElementById('translation-results-container');
        this.reviewResultContainer = document.getElementById('review-result-container');
        this.translateBtn = document.getElementById('translate-btn');
        this.reviewBtn = document.getElementById('review-btn');
        this.addModelBtn = document.getElementById('add-model-btn');
        this.translateStatus = document.getElementById('translate-status');
        this.reviewStatus = document.getElementById('review-status');
    }

    renderModelDropdown(models, selectorId, selectedModel) {
        const select = document.createElement('select');
        select.id = selectorId;
        select.innerHTML = `<option value="">-- 选择一个模型 --</option>`;
        models.forEach(model => {
            const option = document.createElement('option');
            option.value = model.id;
            option.textContent = model.id;
            if (model.id === selectedModel) {
                option.selected = true;
            }
            select.appendChild(option);
        });
        return select;
    }

    addModelSelector(id, models, selectedModel, onRemove) {
        const item = document.createElement('div');
        item.className = 'model-selector-item';
        item.dataset.id = id;

        const select = this.renderModelDropdown(models, `model-select-${id}`, selectedModel);
        
        const removeBtn = document.createElement('button');
        removeBtn.textContent = '移除';
        removeBtn.className = 'small-btn';
        removeBtn.onclick = () => onRemove(id);

        item.appendChild(select);
        item.appendChild(removeBtn);
        this.modelSelectorsContainer.appendChild(item);
    }
    
    updateReviewerModelList(models, selectedModel) {
        this.reviewerModelSelect.innerHTML = `<option value="">-- 选择评审模型 --</option>`;
        models.forEach(model => {
            const option = document.createElement('option');
            option.value = model.id;
            option.textContent = model.id;
            if (model.id === selectedModel) {
                option.selected = true;
            }
            this.reviewerModelSelect.appendChild(option);
        });
    }

    renderPromptVariables(variables, values, onVariableChange) {
        this.promptVariablesContainer.innerHTML = '';
        if (variables.length === 0) return;

        variables.forEach(variable => {
            if (variable === 'text') return; // 'text' is the source text, not a user input here

            const group = document.createElement('div');
            group.className = 'variable-input-group';

            const label = document.createElement('label');
            label.textContent = variable;
            group.appendChild(label);
            
            const currentValue = values[variable] || '';
            let inputElement;

            inputElement = document.createElement('input');
            inputElement.type = 'text';

            inputElement.id = `var-${variable}`;
            inputElement.value = currentValue;
            inputElement.oninput = () => onVariableChange(variable, inputElement.value);
            group.appendChild(inputElement);
            this.promptVariablesContainer.appendChild(group);
        });
    }

    setLoadingState(type, isLoading, message = '') {
        const btn = type === 'translate' ? this.translateBtn : this.reviewBtn;
        const status = type === 'translate' ? this.translateStatus : this.reviewStatus;
        
        btn.disabled = isLoading;
        status.textContent = isLoading ? message : '';
    }

    renderTranslationResult(model, text, id) {
        const card = document.createElement('div');
        card.className = 'translation-result-card';
        card.id = `result-card-${id}`;

        const header = document.createElement('div');
        header.className = 'card-header';
        header.innerHTML = `<span>${model} (ID: ${id})</span><span>▼</span>`;

        const body = document.createElement('div');
        body.className = 'card-body';
        body.textContent = text;
        
        header.onclick = () => {
            body.classList.toggle('show');
            header.querySelector('span:last-child').textContent = body.classList.contains('show') ? '▲' : '▼';
        };

        card.appendChild(header);
        card.appendChild(body);
        this.translationResultsContainer.appendChild(card);
        
        // Auto-expand the first result
        if (this.translationResultsContainer.children.length === 1) {
             header.click();
        }
    }
    
    renderReviewResult(reviewData, modelNames) {
        this.reviewResultContainer.innerHTML = ''; // Clear previous results

        if (!reviewData.ranking || !reviewData.overall_summary) {
            this.reviewResultContainer.innerHTML = `<p>评审失败：返回的JSON格式不正确。</p><pre>${JSON.stringify(reviewData, null, 2)}</pre>`;
            return;
        }

        const summary = document.createElement('p');
        summary.innerHTML = `<strong>综合评审:</strong> ${reviewData.overall_summary}`;
        this.reviewResultContainer.appendChild(summary);

        const table = document.createElement('table');
        table.innerHTML = `
            <thead>
                <tr>
                    <th class="rank-col">排名</th>
                    <th class="model-col">模型 (ID)</th>
                    <th>评审理由</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;
        const tbody = table.querySelector('tbody');

        reviewData.ranking.sort((a, b) => a.rank - b.rank).forEach(item => {
            const row = document.createElement('tr');
            const modelName = modelNames[item.id] || item.id;
            row.innerHTML = `
                <td>${item.rank}</td>
                <td>${modelName}</td>
                <td>${item.reason}</td>
            `;
            tbody.appendChild(row);
        });

        this.reviewResultContainer.appendChild(table);
    }
    
    clearResults() {
        this.translationResultsContainer.innerHTML = '';
        this.reviewResultContainer.innerHTML = '';
    }
}

const ui = new UI();
