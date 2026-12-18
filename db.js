var mysql = require('mysql');

// .env 파일의 환경 변수를 읽어옴
require('dotenv').config();

// mysql 데이터베이스에 접속한다.
var client = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || '3306',
    user: process.env.DB_USERID,
    password: process.env.DB_PASSWD,
    database: process.env.DB_NAME || 'bookdb',
    dateStrings: true
});

// 접속 시도. 실패하면 원인을 콘솔에 보여 준다.
client.connect(function (err) {
    if (err) {
        console.log('!!! DB에 접속할 수 없습니다 !!! (.env의 접속 정보와 MySQL 실행 여부를 확인하세요)');
        console.log(err.message);
    } else {
        console.log('DB 접속 성공');
    }
});

module.exports = client;
