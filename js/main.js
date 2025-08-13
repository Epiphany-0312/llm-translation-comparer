class App {
    constructor(api, ui, config) {
        this.api = api;
        this.ui = ui;
        this.defaultConfig = config;
        this.state = {
            apiConfig: {
                url: '',
                key: ''
            },
            models: [],
            comparerModels: [{ id: 1, selected: '' }],
            translationPrompt: this.defaultConfig.translationPrompt,
            reviewPrompt: this.defaultConfig.reviewPrompt,
            promptVariables: {},
            sourceText: ''
        };
        this.nextComparerId = 2;
    }

    init() {
        this.loadStateFromLocalStorage();
        this.setupEventListeners();
        this.ui.apiUrlInput.value = this.state.apiConfig.url;
        this.ui.apiKeyInput.value = this.state.apiConfig.key;
        this.ui.translationPromptInput.value = this.state.translationPrompt;
        this.ui.reviewPromptInput.value = this.state.reviewPrompt;
        this.ui.sourceTextInput.value = this.state.sourceText;
        
        this.updatePromptVariables();
        this.renderComparerModels();
        
        if (this.state.apiConfig.url && this.state.apiConfig.key) {
            this.fetchAndRenderModels();
        }
        
        this.initResizer();
    }
    
    saveStateToLocalStorage() {
        // Do not save models list, as it's fetched from API
        const stateToSave = {
             apiConfig: this.state.apiConfig,
             comparerModels: this.state.comparerModels,
             translationPrompt: this.state.translationPrompt,
             reviewPrompt: this.state.reviewPrompt,
             promptVariables: this.state.promptVariables,
             sourceText: this.state.sourceText,
        };
        localStorage.setItem('translationToolConfig', JSON.stringify(stateToSave));
    }

    loadStateFromLocalStorage() {
        const savedState = localStorage.getItem('translationToolConfig');
        if (savedState) {
            const parsed = JSON.parse(savedState);
            // Merge saved state with default state to ensure all keys are present
            this.state = { ...this.state, ...parsed };
            this.nextComparerId = this.state.comparerModels.length > 0
                ? Math.max(...this.state.comparerModels.map(m => m.id)) + 1
                : 1;
        }
    }

    setupEventListeners() {
        this.ui.apiUrlInput.addEventListener('change', () => this.handleApiConfigChange());
        this.ui.apiKeyInput.addEventListener('change', () => this.handleApiConfigChange());
        this.ui.addModelBtn.addEventListener('click', () => this.addComparerModel());
        this.ui.translationPromptInput.addEventListener('input', () => this.handlePromptChange());
        this.ui.reviewPromptInput.addEventListener('input', () => {
            this.state.reviewPrompt = this.ui.reviewPromptInput.value;
            this.saveStateToLocalStorage();
        });
        this.ui.sourceTextInput.addEventListener('input', () => {
             this.state.sourceText = this.ui.sourceTextInput.value;
             this.saveStateToLocalStorage();
        });
        this.ui.translateBtn.addEventListener('click', () => this.handleTranslate());
        this.ui.reviewBtn.addEventListener('click', () => this.handleReview());

        document.getElementById('export-config-btn').addEventListener('click', () => this.exportConfig());
        document.getElementById('import-config-btn').addEventListener('click', () => document.getElementById('import-config-input').click());
        document.getElementById('import-config-input').addEventListener('change', (e) => this.importConfig(e));
        document.getElementById('clear-cache-btn').addEventListener('click', () => this.clearCacheAndReset());
    }

    handleApiConfigChange() {
        this.state.apiConfig.url = this.ui.apiUrlInput.value.trim();
        this.state.apiConfig.key = this.ui.apiKeyInput.value.trim();
        this.saveStateToLocalStorage();
        this.fetchAndRenderModels();
    }
    
    async fetchAndRenderModels() {
        if (!this.state.apiConfig.url || !this.state.apiConfig.key) {
            this.ui.translateBtn.disabled = true;
            return;
        }
        try {
            this.state.models = await this.api.fetchModels(this.state.apiConfig.url, this.state.apiConfig.key);
            this.ui.translateBtn.disabled = false;
            this.ui.reviewerModelSelect.disabled = false;
            this.renderComparerModels();
            this.ui.updateReviewerModelList(this.state.models);
        } catch (error) {
            alert(`获取模型列表失败: ${error.message}`);
            this.ui.translateBtn.disabled = true;
            this.ui.reviewerModelSelect.disabled = true;
        }
    }

    addComparerModel() {
        const newId = this.nextComparerId++;
        this.state.comparerModels.push({ id: newId, selected: '' });
        this.ui.addModelSelector(newId, this.state.models, '', (id) => this.removeComparerModel(id));
        this.saveStateToLocalStorage();
    }

    removeComparerModel(id) {
        this.state.comparerModels = this.state.comparerModels.filter(m => m.id !== id);
        this.renderComparerModels();
        this.saveStateToLocalStorage();
    }

    renderComparerModels() {
        this.ui.modelSelectorsContainer.innerHTML = '';
        if (this.state.comparerModels.length === 0) {
            this.addComparerModel(); // Always have at least one
        } else {
            this.state.comparerModels.forEach(model => {
                this.ui.addModelSelector(model.id, this.state.models, model.selected, (id) => this.removeComparerModel(id));
            });
        }
        this.bindComparerModelSelectListeners();
    }

    bindComparerModelSelectListeners() {
        this.state.comparerModels.forEach(model => {
            const selectEl = document.getElementById(`model-select-${model.id}`);
            if (selectEl) {
                selectEl.onchange = (e) => {
                    model.selected = e.target.value;
                    this.saveStateToLocalStorage();
                };
            }
        });
    }

    handlePromptChange() {
        this.state.translationPrompt = this.ui.translationPromptInput.value;
        this.updatePromptVariables();
        this.saveStateToLocalStorage();
    }

    updatePromptVariables() {
        const regex = /\{\{([a-zA-Z0-9_]+)\}\}/g;
        const variables = new Set();
        let match;
        while ((match = regex.exec(this.state.translationPrompt)) !== null) {
            variables.add(match[1]);
        }
        this.ui.renderPromptVariables(Array.from(variables), this.state.promptVariables, (key, value) => {
            this.state.promptVariables[key] = value;
            this.saveStateToLocalStorage();
        });
    }

    buildPrompt(text) {
        let finalPrompt = this.state.translationPrompt;
        
        // Replace standard variables
        for (const [key, value] of Object.entries(this.state.promptVariables)) {
            let processedValue = value;
            finalPrompt = finalPrompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), processedValue);
        }
        
        // Replace the main text variable
        const processedText = text.split('\n').join('%%');
        finalPrompt = finalPrompt.replace(/\{\{text\}\}/g, processedText);
        
        return finalPrompt;
    }

    async handleTranslate() {
        const sourceText = this.ui.sourceTextInput.value;
        if (!sourceText) {
            alert('请输入待翻译的原文。');
            return;
        }

        const selectedModels = this.state.comparerModels
            .map(m => document.getElementById(`model-select-${m.id}`)?.value)
            .filter(Boolean);
        
        if (selectedModels.length === 0) {
            alert('请至少选择一个模型进行翻译。');
            return;
        }

        this.ui.clearResults();
        this.ui.setLoadingState('translate', true, '翻译中...');
        this.ui.reviewBtn.disabled = true;

        const translationPromises = selectedModels.map((model, index) => {
            const finalPrompt = this.buildPrompt(sourceText);
            return this.api.fetchTranslation(this.state.apiConfig.url, this.state.apiConfig.key, model, finalPrompt)
                .then(result => ({ model, result: result.replace(/%%/g, '\n'), id: `translation_${index + 1}` }))
                .catch(error => ({ model, error: error.message, id: `translation_${index + 1}` }));
        });

        const results = await Promise.all(translationPromises);
        
        results.forEach(res => {
            const text = res.error ? `错误: ${res.error}` : res.result;
            this.ui.renderTranslationResult(res.model, text, res.id);
        });

        this.ui.setLoadingState('translate', false);
        this.ui.reviewBtn.disabled = results.some(r => r.error);
    }
    
    async handleReview() {
        const reviewerModel = this.ui.reviewerModelSelect.value;
        if (!reviewerModel) {
            alert('请选择一个评审专家模型。');
            return;
        }
        
        const sourceText = this.ui.sourceTextInput.value;
        const translations = {};
        const modelNames = {};

        const resultCards = this.ui.translationResultsContainer.querySelectorAll('.translation-result-card');
        resultCards.forEach(card => {
            const id = card.id.replace('result-card-', '');
            const modelName = card.querySelector('.card-header span:first-child').textContent.split(' (')[0];
            const content = card.querySelector('.card-body').textContent;
            translations[id] = content;
            modelNames[id] = modelName;
        });

        if (Object.keys(translations).length === 0) {
            alert('没有可供评审的翻译结果。');
            return;
        }

        let translationsForReview = '';
        for (const [id, text] of Object.entries(translations)) {
            translationsForReview += `<translation id="${id}">\n${text}\n</translation>\n\n`;
        }

        let finalPrompt = this.state.reviewPrompt
            .replace('{{user_language}}', navigator.languages[0] || 'en-US')
            .replace('{{source_text}}', sourceText)
            .replace('{{translations_for_review}}', translationsForReview);
        
        this.ui.setLoadingState('review', true, '评审中...');

        let rawResult;
        try {
            rawResult = await this.api.fetchTranslation(this.state.apiConfig.url, this.state.apiConfig.key, reviewerModel, finalPrompt);
            const cleanedJson = this.api.cleanJsonString(rawResult);
            if (!cleanedJson) {
                throw new Error("评审模型返回了空的回应。");
            }
            const reviewData = JSON.parse(cleanedJson);
            this.ui.renderReviewResult(reviewData, modelNames);
        } catch (error) {
            alert(`评审失败: ${error.message}`);
            this.ui.reviewResultContainer.innerHTML = `<p>评审失败。请检查控制台获取更多信息。</p>`;
            console.error("Review Error:", error);
            if (rawResult !== undefined) {
                console.error("来自模型的原始回应:", rawResult);
            }
        } finally {
            this.ui.setLoadingState('review', false);
        }
    }

    initResizer() {
        const resizer = document.getElementById('resizer');
        const leftPanel = resizer.closest('.left-panel');
        const rightPanel = document.querySelector('.right-panel');
        
        let x = 0;
        let leftWidth = 0;

        const mouseDownHandler = (e) => {
            x = e.clientX;
            leftWidth = leftPanel.getBoundingClientRect().width;
            document.addEventListener('mousemove', mouseMoveHandler);
            document.addEventListener('mouseup', mouseUpHandler);
        };

        const mouseMoveHandler = (e) => {
            const dx = e.clientX - x;
            const newLeftWidth = ((leftWidth + dx) * 100) / resizer.parentNode.getBoundingClientRect().width;
            leftPanel.style.flexBasis = `${newLeftWidth}%`;
            rightPanel.style.flexBasis = `${100 - newLeftWidth}%`;
        };

        const mouseUpHandler = () => {
            document.removeEventListener('mousemove', mouseMoveHandler);
            document.removeEventListener('mouseup', mouseUpHandler);
        };

        resizer.addEventListener('mousedown', mouseDownHandler);
    }
    
    exportConfig() {
        this.saveStateToLocalStorage(); // Ensure latest state is captured
        const configToExport = localStorage.getItem('translationToolConfig');
        const blob = new Blob([configToExport], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'translator-config.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    importConfig(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const text = e.target.result;
                // Basic validation
                JSON.parse(text); 
                localStorage.setItem('translationToolConfig', text);
                // Reload the application to apply the new config
                window.location.reload();
            } catch (error) {
                alert('导入配置失败：文件格式不正确或已损坏。');
                console.error('Import Error:', error);
            }
        };
        reader.readAsText(file);
        // Reset input so the same file can be loaded again
        event.target.value = '';
    }

    clearCacheAndReset() {
        if (confirm('您确定要清除所有本地保存的配置并重置为默认设置吗？此操作无法撤销。')) {
            localStorage.removeItem('translationToolConfig');
            window.location.reload();
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const app = new App(api, ui, DEFAULT_CONFIG);
    app.init();
});
