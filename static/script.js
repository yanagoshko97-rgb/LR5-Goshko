// Блок хранения цветов рамок распознавания
// Для каждого класса объекта сохраняется свой цвет ограничивающей рамки.
var bounding_box_colors = {};


// Блок хранения пользовательского порога достоверности
// Значение изменяется ползунком Prediction Confidence.
var user_confidence = 0.6;


// Блок набора цветов для рамок объектов
// Цвет выбирается случайным образом для каждого нового класса.
var color_choices = [
  "#C7FC00",
  "#FF00FF",
  "#8622FF",
  "#FE0056",
  "#00FFCE",
  "#FF8000",
  "#00B7EB",
  "#FFFF00",
  "#0E7AFE",
  "#FFABAB",
  "#0000FF",
  "#CCCCCC",
];


// Блок инициализации canvas
// Canvas используется для отображения рамок и подписей поверх видео.
var canvas_painted = false;
var canvas = document.getElementById("video_canvas");
var ctx = canvas.getContext("2d");


// Блок инициализации модели Roboflow
// Создается объект движка инференса и переменная для хранения идентификатора модели.
const inferEngine = new inferencejs.InferenceEngine();
var modelWorkerId = null;


// Блок обработки видеокадров
// Выполняет запуск модели для каждого кадра и отображение результатов распознавания.
function detectFrame() {

  // Проверка загрузки модели.
  if (!modelWorkerId) return requestAnimationFrame(detectFrame);

  // Передача текущего кадра в модель компьютерного зрения.
  inferEngine.infer(modelWorkerId, new inferencejs.CVImage(video)).then(function(predictions) {

    // Блок первоначальной настройки canvas.
    if (!canvas_painted) {
      var video_start = document.getElementById("video1");

      canvas.top = video_start.top;
      canvas.left = video_start.left;

      // Размещение canvas поверх видеопотока.
      canvas.style.top = video_start.top + "px";
      canvas.style.left = video_start.left + "px";
      canvas.style.position = "absolute";

      video_start.style.display = "block";
      canvas.style.display = "absolute";

      canvas_painted = true;

      // Скрытие надписи Loading после загрузки модели.
      var loading = document.getElementById("loading");
      loading.style.display = "none";
    }

    // Запуск обработки следующего кадра.
    requestAnimationFrame(detectFrame);

    // Очистка canvas перед новой отрисовкой.
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Отрисовка результатов распознавания.
    if (video) {
      drawBoundingBoxes(predictions, ctx)
    }
  });
}


// Блок отображения результатов распознавания
// Выполняет отрисовку рамок и подписей объектов.
function drawBoundingBoxes(predictions, ctx) {

  // Обработка каждого найденного объекта.
  for (var i = 0; i < predictions.length; i++) {

    var confidence = predictions[i].confidence;

    // Вывод текущего значения порога достоверности в консоль.
    console.log(user_confidence)

    // Фильтрация объектов с низкой достоверностью.
    if (confidence < user_confidence) {
      continue
    }

    // Назначение цвета рамки для класса объекта.
    if (predictions[i].class in bounding_box_colors) {
      ctx.strokeStyle = bounding_box_colors[predictions[i].class];
    } else {

      // Случайный выбор нового цвета.
      var color =
        color_choices[Math.floor(Math.random() * color_choices.length)];

      ctx.strokeStyle = color;

      // Удаление использованного цвета из списка.
      color_choices.splice(color_choices.indexOf(color), 1);

      bounding_box_colors[predictions[i].class] = color;
    }

    // Получение координат ограничивающей рамки объекта.
    var prediction = predictions[i];

    var x = prediction.bbox.x - prediction.bbox.width / 2;
    var y = prediction.bbox.y - prediction.bbox.height / 2;

    var width = prediction.bbox.width;
    var height = prediction.bbox.height;

    // Формирование рамки объекта.
    ctx.rect(x, y, width, height);

    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fill();

    // Отрисовка рамки.
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = "4";
    ctx.strokeRect(x, y, width, height);

    // Вывод названия класса и процента достоверности.
    ctx.font = "25px Arial";
    ctx.fillText(
      prediction.class + " " + Math.round(confidence * 100) + "%",
      x,
      y - 10
    );
  }
}


// Блок получения доступа к веб-камере
// Запрашивает разрешение пользователя и запускает приложение.
function webcamInference() {

  var loading = document.getElementById("loading");
  loading.style.display = "block";

  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } })

    .then(function(stream) {

      // Создание видеоэлемента для отображения потока с камеры.
      video = document.createElement("video");
      video.srcObject = stream;
      video.id = "video1";

      // Скрытие видео до полной загрузки.
      video.style.display = "none";
      video.setAttribute("playsinline", "");

      document.getElementById("video_canvas").after(video);

      // Запуск видео после загрузки метаданных.
      video.onloadedmetadata = function() {
        video.play();
      }

      // Блок настройки размеров видео и canvas.
      video.onplay = function() {

        height = video.videoHeight;
        width = video.videoWidth;

        video.width = width;
        video.height = height;

        video.style.width = "640px";
        video.style.height = "480px";

        canvas.style.width = "640px";
        canvas.style.height = "480px";

        canvas.width = width;
        canvas.height = height;

        document.getElementById("video_canvas").style.display = "block";
      };

      ctx.scale(1, 1);

      // Блок загрузки модели Roboflow.
      inferEngine.startWorker(
        MODEL_NAME,
        MODEL_VERSION,
        publishable_key,
        [{ scoreThreshold: CONFIDENCE_THRESHOLD }]
      )
      .then((id) => {

        // Сохранение идентификатора модели.
        modelWorkerId = id;

        // Запуск распознавания объектов.
        detectFrame();
      });
    })

    // Блок обработки ошибок.
    .catch(function(err) {
      console.log(err);
    });
}


// Блок изменения порога достоверности
// Получает значение ползунка и сохраняет его в переменной user_confidence.
function changeConfidence () {
  user_confidence =
    document.getElementById("confidence").value / 100;
}


// Блок обработки событий интерфейса
// Отслеживает изменение значения ползунка Prediction Confidence.
document.getElementById("confidence")
  .addEventListener("input", changeConfidence);


// Блок запуска приложения
// После загрузки страницы активируется работа с веб-камерой и моделью.
webcamInference();