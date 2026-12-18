// routes/book.js - 도서(book)와 도서 리뷰(book_review)의 CRUD 라우터
var fs = require('fs');
var path = require('path');
var express = require('express');
var client = require('../db');

var router = express.Router();

// 도서 사진이 저장되는 폴더 (static 미들웨어로 /images/파일명 주소로 접근 가능)
var IMAGE_DIR = path.join(__dirname, '..', 'public', 'images');

// ---------------------------------------------------------------------------
// 공통 함수
// ---------------------------------------------------------------------------

// 쿼리 오류가 났을 때 콘솔에 기록하고 브라우저에는 500 오류를 돌려준다
function handleError(res, err, msg) {
    console.log(msg + ' 쿼리 문장에 오류가 있습니다.');
    console.log(err);
    res.status(500).send('<h1>서버 오류</h1><p>' + msg + ' 처리 중 오류가 발생했습니다.</p><a href="/">도서 목록</a>');
}

// 브라우저가 보낸 base64 사진(data URL)을 파일로 저장하고 저장된 파일명을 돌려준다.
//  - imageData : 브라우저가 보낸 base64 문자열 (data URL)
//  - isbn      : 파일 이름으로 사용
// 사진이 없거나 형식이 올바르지 않으면 null 을 돌려준다.
function saveImage(imageData, isbn) {
    if (!imageData) return null;

    // data URL 을 "이미지 종류"와 "base64 본문"으로 분리
    var m = /^data:image\/(png|jpeg|jpg|gif);base64,(.+)$/.exec(imageData);
    if (!m) return null;

    var ext = (m[1] === 'jpeg') ? 'jpg' : m[1];
    // 파일명에 경로 문자(../ 등)가 들어가 외부 폴더에 저장되는 것을 막기 위해 영문/숫자만 남긴다
    var safeName = String(isbn).replace(/[^0-9A-Za-z]/g, '') || 'book' + Date.now();
    var fileName = safeName + '.' + ext;

    // base64 문자열을 바이너리(Buffer)로 바꿔 파일로 저장
    fs.writeFileSync(path.join(IMAGE_DIR, fileName), Buffer.from(m[2], 'base64'));
    return fileName;
}

// 저장된 사진 파일을 삭제한다 (파일이 없어도 오류 없이 넘어간다)
function removeImage(fileName) {
    if (!fileName) return;
    var target = path.join(IMAGE_DIR, path.basename(fileName));
    fs.unlink(target, function () { });
}

// ---------------------------------------------------------------------------
// 도서 목록 (Read)  GET /
// ---------------------------------------------------------------------------
router.get('/', function (req, res) {
    // 도서 + 리뷰 수 + 평균 별점을 한 번에 조회 (LEFT JOIN 이라 리뷰가 없는 도서도 나온다)
    var sql =
        'SELECT b.book_id, b.title, b.author, b.publisher, b.pub_date, ' +
        '       COUNT(r.review_no) AS review_cnt, ' +
        '       ROUND(AVG(r.rating), 1) AS avg_rating ' +
        'FROM book b LEFT JOIN book_review r ON b.book_id = r.book_id ' +
        'GROUP BY b.book_id, b.title, b.author, b.publisher, b.pub_date ' +
        'ORDER BY b.book_id';
    client.query(sql, function (err, results) {
        if (err) return handleError(res, err, 'select all');
        res.render('book_list', { data: results });
    });
});

// ---------------------------------------------------------------------------
// 도서 삭제 (Delete)  GET /delete/:id
// ---------------------------------------------------------------------------
router.get('/delete/:id', function (req, res) {
    var id = req.params.id;
    // 먼저 사진 파일명을 조회해 둔다 (삭제 후에는 알 수 없으므로)
    client.query('SELECT image FROM book WHERE book_id = ?', [id], function (err, rows) {
        if (err) return handleError(res, err, 'select image');
        // 외래키 때문에 자식인 리뷰를 먼저 지우고 나서 도서를 지운다
        client.query('DELETE FROM book_review WHERE book_id = ?', [id], function (err) {
            if (err) return handleError(res, err, 'delete review');
            client.query('DELETE FROM book WHERE book_id = ?', [id], function (err) {
                if (err) return handleError(res, err, 'delete book');
                if (rows.length > 0) removeImage(rows[0].image);
                res.redirect('/');
            });
        });
    });
});

// ---------------------------------------------------------------------------
// 도서 추가 (Create)  GET /insert (입력 화면), POST /insert (저장)
// ---------------------------------------------------------------------------
router.get('/insert', function (req, res) {
    res.render('book_insert.html');
});

router.post('/insert', function (req, res) {
    var body = req.body;
    // 사진이 있으면 ISBN.확장자 로 저장하고, 없으면 빈 문자열(image 컬럼은 not null)
    var imageName = saveImage(body.imageData, body.isbn) || '';

    client.query(
        'INSERT INTO book (title, author, publisher, pub_date, tot_page, isbn, price, image) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [body.title, body.author, body.publisher, body.pub_date,
         body.tot_page, body.isbn, body.price, imageName],
        function (err) {
            if (err) return handleError(res, err, 'insert book');
            res.redirect('/');
        });
});

// ---------------------------------------------------------------------------
// 도서 수정 (Update)  GET /edit/:id (수정 화면), POST /edit/:id (저장)
// ---------------------------------------------------------------------------
router.get('/edit/:id', function (req, res) {
    client.query('SELECT * FROM book WHERE book_id = ?', [req.params.id], function (err, results) {
        if (err) return handleError(res, err, 'select book');
        if (results.length === 0) return res.redirect('/');
        res.render('book_edit', { data: results[0] });
    });
});

router.post('/edit/:id', function (req, res) {
    var body = req.body;
    var id = req.params.id;

    client.query('SELECT image FROM book WHERE book_id = ?', [id], function (err, rows) {
        if (err) return handleError(res, err, 'select image');
        if (rows.length === 0) return res.redirect('/');

        // 새 사진을 올렸으면 교체, 아니면 기존 파일명을 그대로 유지한다
        var oldImage = rows[0].image;
        var newImage = saveImage(body.imageData, body.isbn);
        var imageName = newImage || oldImage;

        client.query(
            'UPDATE book SET title=?, author=?, publisher=?, pub_date=?, tot_page=?, isbn=?, price=?, image=? ' +
            'WHERE book_id=?',
            [body.title, body.author, body.publisher, body.pub_date,
             body.tot_page, body.isbn, body.price, imageName, id],
            function (err) {
                if (err) return handleError(res, err, 'update book');
                // 확장자가 달라져 파일명이 바뀐 경우 예전 파일은 지운다
                if (newImage && oldImage && oldImage !== newImage) removeImage(oldImage);
                res.redirect('/');
            });
    });
});

// ---------------------------------------------------------------------------
// 도서 리뷰 페이지  GET /review/:id (도서 정보 + 리뷰 목록), POST /review/:id (리뷰 추가)
// ---------------------------------------------------------------------------
router.get('/review/:id', function (req, res) {
    var id = req.params.id;
    client.query('SELECT * FROM book WHERE book_id = ?', [id], function (err, books) {
        if (err) return handleError(res, err, 'select book');
        if (books.length === 0) return res.redirect('/');
        client.query('SELECT * FROM book_review WHERE book_id = ? ORDER BY review_no', [id],
            function (err, reviews) {
                if (err) return handleError(res, err, 'select review');
                res.render('book_review', { book: books[0], reviews: reviews });
            });
    });
});

router.post('/review/:id', function (req, res) {
    var id = req.params.id;
    // 별점은 1~5 범위의 정수로 제한한다 (범위를 벗어나면 5로 처리)
    var rating = parseInt(req.body.rating, 10);
    if (!(rating >= 1 && rating <= 5)) rating = 5;

    client.query('INSERT INTO book_review (writer, content, book_id, rating) VALUES (?, ?, ?, ?)',
        [req.body.writer, req.body.content, id, rating],
        function (err) {
            if (err) return handleError(res, err, 'insert review');
            res.redirect('/review/' + id);
        });
});

// [새 기능] 리뷰 삭제  GET /review/:id/delete/:no
router.get('/review/:id/delete/:no', function (req, res) {
    // book_id 도 함께 조건에 넣어, 다른 도서의 리뷰가 지워지는 일을 막는다
    client.query('DELETE FROM book_review WHERE review_no = ? AND book_id = ?',
        [req.params.no, req.params.id],
        function (err) {
            if (err) return handleError(res, err, 'delete review');
            res.redirect('/review/' + req.params.id);
        });
});

module.exports = router;
