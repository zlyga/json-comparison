let file1Content = null;
let file2Content = null;
let file1Name = null;
let file2Name = null;
let lastDifferences = null;

const fileInput1 = document.getElementById('file1');
const fileInput2 = document.getElementById('file2');
const fileBox1 = document.getElementById('fileBox1');
const fileBox2 = document.getElementById('fileBox2');
const fileName1 = document.getElementById('fileName1');
const fileName2 = document.getElementById('fileName2');
const compareBtn = document.getElementById('compareBtn');
const resultDiv = document.getElementById('result');
const resultContent = document.getElementById('resultContent');
const errorDiv = document.getElementById('error');

// Функция для обработки файла
function handleFile(file, fileBox, fileNameElement, setContentCallback, setNameCallback) {
    if (!file) {
        setContentCallback(null);
        setNameCallback(null);
        fileBox.classList.remove('has-file');
        fileNameElement.textContent = 'Файл не выбран';
        checkFilesReady();
        return;
    }

    if (!file.name.toLowerCase().endsWith('.json')) {
        showError('Файл «' + file.name + '» не является JSON. Выберите файл с расширением .json');
        setContentCallback(null);
        setNameCallback(null);
        fileBox.classList.remove('has-file');
        fileNameElement.textContent = 'Файл не выбран';
        checkFilesReady();
        return;
    }

    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            JSON.parse(e.target.result);
            setContentCallback(e.target.result);
            setNameCallback(file.name);
            fileNameElement.textContent = file.name;
            fileBox.classList.add('has-file');
            hideError();
            checkFilesReady();
            console.log('Файл загружен:', file.name);
        } catch (error) {
            showError('Ошибка в файле «' + file.name + '»: невалидный JSON. Проверьте формат.');
            setContentCallback(null);
            setNameCallback(null);
            fileBox.classList.remove('has-file');
            fileNameElement.textContent = 'Файл не выбран';
            checkFilesReady();
        }
    };

    reader.onerror = function() {
        showError('Ошибка чтения файла «' + file.name + '»');
        setContentCallback(null);
        setNameCallback(null);
        fileBox.classList.remove('has-file');
        fileNameElement.textContent = 'Файл не выбран';
        checkFilesReady();
    };

    reader.readAsText(file);
}

// Сброс input при клике на label
document.querySelector('#fileBox1 .file-label').addEventListener('click', function() {
    fileInput1.value = '';
});

document.querySelector('#fileBox2 .file-label').addEventListener('click', function() {
    fileInput2.value = '';
});

// Обработчик первого файла
fileInput1.addEventListener('change', function(event) {
    const file = event.target.files[0];
    handleFile(file, fileBox1, fileName1, 
        function(content) { file1Content = content; },
        function(name) { file1Name = name; }
    );
});

// Обработчик второго файла
fileInput2.addEventListener('change', function(event) {
    const file = event.target.files[0];
    handleFile(file, fileBox2, fileName2, 
        function(content) { file2Content = content; },
        function(name) { file2Name = name; }
    );
});

// Проверяем, загружены ли оба файла
function checkFilesReady() {
    const isReady = file1Content !== null && file2Content !== null;
    compareBtn.disabled = !isReady;
    console.log('Проверка готовности:', isReady, 'file1:', file1Content !== null, 'file2:', file2Content !== null);
    
    if (!isReady) {
        hideResult();
    }
}

// Проверка, является ли значение объектом
function isObject(val) {
    return val !== null && typeof val === 'object';
}


function compareObjects(obj1, obj2, path) {
    const differences = [];
    path = path || '';

    const allKeys = new Set([
        ...Object.keys(obj1 || {}),
        ...Object.keys(obj2 || {})
    ]);

    allKeys.forEach(function(key) {
        const fullPath = path ? path + '.' + key : key;
        const val1 = obj1 ? obj1[key] : undefined;
        const val2 = obj2 ? obj2[key] : undefined;

        // Поле удалено
        if (val1 !== undefined && val2 === undefined) {
            differences.push({
                field: fullPath,
                type: 'removed',
                value1: val1,
                value2: null,
                message: 'Поле удалено во втором файле'
            });
        }
        // Поле добавлено
        else if (val1 === undefined && val2 !== undefined) {
            differences.push({
                field: fullPath,
                type: 'added',
                value1: null,
                value2: val2,
                message: 'Поле добавлено во втором файле'
            });
        }
        // Оба объекты 
        else if (isObject(val1) && isObject(val2) && !Array.isArray(val1) && !Array.isArray(val2)) {
            const nestedDiffs = compareObjects(val1, val2, fullPath);
            differences.push(...nestedDiffs);
        }
        // Оба массивы
        else if (Array.isArray(val1) && Array.isArray(val2)) {
            const maxLen = Math.max(val1.length, val2.length);
            for (let i = 0; i < maxLen; i++) {
                const itemPath = fullPath + '[' + i + ']';
                const item1 = val1[i];
                const item2 = val2[i];

                if (item1 === undefined) {
                    differences.push({
                        field: itemPath,
                        type: 'added',
                        value1: null,
                        value2: item2,
                        message: 'Элемент добавлен во втором файле'
                    });
                } else if (item2 === undefined) {
                    differences.push({
                        field: itemPath,
                        type: 'removed',
                        value1: item1,
                        value2: null,
                        message: 'Элемент удалён во втором файле'
                    });
                } else if (isObject(item1) && isObject(item2) && !Array.isArray(item1)) {
                    const nestedDiffs = compareObjects(item1, item2, itemPath);
                    differences.push(...nestedDiffs);
                } else if (JSON.stringify(item1) !== JSON.stringify(item2)) {
                    differences.push({
                        field: itemPath,
                        type: 'changed',
                        value1: item1,
                        value2: item2,
                        message: 'Значение изменено'
                    });
                }
            }
        }
        // Значения различаются
        else if (JSON.stringify(val1) !== JSON.stringify(val2)) {
            differences.push({
                field: fullPath,
                type: 'changed',
                value1: val1,
                value2: val2,
                message: 'Значение изменено'
            });
        }
    });

    return differences;
}

// Форматирование значения
function formatValue(val) {
    if (val === null || val === undefined) {
        return 'нет значения';
    }
    if (typeof val === 'string') {
        return '"' + val + '"';
    }
    if (typeof val === 'object') {
        return JSON.stringify(val);
    }
    return String(val);
}

// Скачать результат как TXT файл
function downloadResult(differences) {
    let content = '';
    content += 'Результат сравнения JSON файлов\n';
    content += 'Файл 1: ' + (file1Name || 'неизвестно') + '\n';
    content += 'Файл 2: ' + (file2Name || 'неизвестно') + '\n\n';
    
    if (differences.length === 0) {
        content += 'Файлы полностью одинаковые\n';
    } else {
        content += 'Файлы различаются\n';
        content += 'Найдено отличий: ' + differences.length + '\n\n';
        
        differences.forEach(function(diff, index) {
            content += 'Отличие ' + (index + 1) + ':\n';
            content += 'Поле: ' + diff.field + '\n';
            
            if (diff.type === 'changed') {
                content += '  Значение в первом файле: ' + formatValue(diff.value1) + '\n';
                content += '  Значение во втором файле: ' + formatValue(diff.value2) + '\n';
            } else if (diff.type === 'added') {
                content += '  Статус: поле добавлено во втором файле\n';
                content += '  Значение: ' + formatValue(diff.value2) + '\n';
            } else if (diff.type === 'removed') {
                content += '  Статус: поле удалено из второго файла\n';
                content += '  Значение в первом файле: ' + formatValue(diff.value1) + '\n';
            }
            content += '\n';
        });
    }
    
    // Скачиваем файл
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'result.txt';
    link.click();
    URL.revokeObjectURL(url);
}

// Сравнение файлов
compareBtn.addEventListener('click', function() {
    hideError();
    hideResult();

    if (!file1Content || !file2Content) {
        showError('Пожалуйста, загрузите оба файла');
        return;
    }

    try {
        const obj1 = JSON.parse(file1Content);
        const obj2 = JSON.parse(file2Content);
        
        // Находим различия по полям
        lastDifferences = compareObjects(obj1, obj2, '');
        
        // Показываем на странице
        showResult(lastDifferences);
        
        // Автоматически скачиваем файл
        downloadResult(lastDifferences);
    } catch (error) {
        showError('Ошибка при сравнении JSON: ' + error.message);
    }
});

// Показать результат 
function showResult(differences) {
    resultDiv.style.display = 'block';

    if (differences.length === 0) {
        resultContent.innerHTML = '<div class="result-same">Файлы полностью одинаковые</div>';
    } else {
        let html = '<div class="result-different">';
        html += '<strong>Файлы различаются</strong><br>';
        html += '<strong>Найдено отличий: ' + differences.length + '</strong><br><br>';
        
        // Кнопка для повторного скачивания
        html += '<button onclick="downloadResult(lastDifferences)" style="background: #4299e1; padding: 10px 24px; font-size: 14px; margin-bottom: 20px; color: white; border: none; border-radius: 8px; cursor: pointer;">📥 Скачать результат (TXT)</button><br><br>';
        
        differences.forEach(function(diff, index) {
            html += '<div style="margin-bottom: 15px; padding: 12px; background: #fff; border-radius: 8px; border: 1px solid #e2e8f0;">';
            
            if (diff.type === 'changed') {
                html += '<span style="color: #d69e2e;">●</span> ';
                html += '<strong>Поле:</strong> <code>' + escapeHtml(diff.field) + '</code><br>';
                html += '<span style="color: #e53e3e;">− ' + formatValue(diff.value1) + '</span><br>';
                html += '<span style="color: #38a169;">+ ' + formatValue(diff.value2) + '</span>';
            } else if (diff.type === 'added') {
                html += '<span style="color: #38a169;">●</span> ';
                html += '<strong>Поле:</strong> <code>' + escapeHtml(diff.field) + '</code><br>';
                html += '<span style="color: #38a169;">+ ' + formatValue(diff.value2) + '</span>';
                html += '<br><small>(' + diff.message + ')</small>';
            } else if (diff.type === 'removed') {
                html += '<span style="color: #e53e3e;">●</span> ';
                html += '<strong>Поле:</strong> <code>' + escapeHtml(diff.field) + '</code><br>';
                html += '<span style="color: #e53e3e;">− ' + formatValue(diff.value1) + '</span>';
                html += '<br><small>(' + diff.message + ')</small>';
            }
            
            html += '</div>';
        });
        
        html += '</div>';
        resultContent.innerHTML = html;
    }
}

// Скрыть результат
function hideResult() {
    resultDiv.style.display = 'none';
}

// Показать ошибку
function showError(message) {
    errorDiv.style.display = 'block';
    errorDiv.textContent = message;
}

// Скрыть ошибку
function hideError() {
    errorDiv.style.display = 'none';
}

// Экранирование HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}