import proxy from "express-http-proxy";

const proxyWithHeaders = (serviceUrl, headers) => {
    return proxy(serviceUrl, {
        proxyReqOptDecorator: (proxyReqOpts,srcReq) => {
            if(srcReq.user){

                proxyReqOpts.headers = ["x-user-id"] = srcReq.user.userId;
            }
            return proxyReqOpts;
        }
    });
};